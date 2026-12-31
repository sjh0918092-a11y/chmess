// 런: 네 층을 내려가며 기계를 이긴다. 층마다 세트를 하나 끝내면 관문이 열리고, 관문을 이기면 아래층으로 간다.
// 영혼이 다하면 끝나고, 다음 런은 새 판으로 첫 층부터 시작한다. 문제집(목차)의 진행 기록과는 따로 저장한다.
import { boardKey, type Board } from './boards';
import { drawFloors, type Floor } from './floors';
import { RUN_FAIL_COST, RUN_SOUL_MAX, RUN_SOUL_START, RUN_SPAR_COST, RUN_WIN_REWARD } from './rules';

const STORAGE_KEY = 'chmess.run.v3';

/** 층 안의 자리. 세트의 몇 번째 판이거나 관문이다 */
export type Place = { set: number; room: number } | 'gate';

export interface Run {
  /** 네 층의 판. 새로고침해도 같은 판이 나오도록 시작할 때 모두 뽑아 둔다 */
  floors: Floor[];
  floor: number;
  /** 지금 층에서 세트마다 이긴 판의 수. 세트의 판은 차례로 열리므로 수만 있으면 된다 */
  done: number[];
  /** 이번 런에서 이긴 판의 수. 거울의 눈이 된다 */
  wins: number;
  soul: number;
}

export { boardKey };

const start = (): Run => {
  const floors = drawFloors();
  return { floors, floor: 0, done: floors[0].sets.map(() => 0), wins: 0, soul: RUN_SOUL_START };
};

function load(): Run | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Run | null;
  } catch { /* 저장소 사용 불가 */ }
  return null;
}

let data = load();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* 무시 */ }
}

const alive = (r: Run | null): r is Run => !!r && r.soul > 0 && !!r.floors[r.floor];

export const run = {
  /** 이어서 할 런이 있는가 */
  active: () => alive(data),
  /** 지금 런. 없거나 끝났으면 새로 시작한다 */
  current(): Run {
    if (!alive(data)) { data = start(); save(); }
    return data!;
  },
  board(at: Place): Board | undefined {
    const f = this.current().floors[data!.floor];
    return at === 'gate' ? f.gate : f.sets[at.set]?.[at.room];
  },
  /** 세트를 하나라도 끝냈는가 */
  gateOpen(): boolean {
    const { floors, floor, done } = this.current();
    return floors[floor].sets.some((set, i) => done[i] >= set.length);
  },
  state(at: Place): 'won' | 'open' | 'locked' {
    if (at === 'gate') return this.gateOpen() ? 'open' : 'locked';
    const n = this.current().done[at.set];
    return at.room < n ? 'won' : at.room === n ? 'open' : 'locked';
  },
  /** 얼마나 깊이 내려왔는가(0~1). 층마다 가장 많이 나아간 세트를 센다. 다른 세트로 옮겨도 되돌아가지 않는다 */
  depth(): number {
    const { floors, floor, done } = this.current(), steps = 1 + floors[0].sets[0].length;
    return (floor * steps + Math.max(...done)) / (floors.length * steps - 1);
  },
  soul: () => data?.soul ?? RUN_SOUL_START,
  /** 마지막 영혼은 연습에 낼 수 없다. 연습만 하다가 도전도 못 하고 런이 끝나지 않게 한다 */
  canSpar: () => (data?.soul ?? 0) > RUN_SPAR_COST,
  paySpar(): boolean {
    if (!this.canSpar()) return false;
    data!.soul -= RUN_SPAR_COST;
    save();
    return true;
  },
  /** 이번 도전에 지면 런이 끝나는가 */
  failEnds: () => (data?.soul ?? 0) <= RUN_FAIL_COST,
  /** 도전에서 졌다. 판은 그대로 남는다. 잃은 양을 돌려준다 */
  fail(): number {
    const r = data!, before = r.soul;
    r.soul = Math.max(0, before - RUN_FAIL_COST);
    save();
    return before - r.soul;
  },
  /** 열려 있는 판을 이겼다. 관문이면 아래층으로 내려간다. 받은 양을 돌려준다 */
  win(at: Place): number {
    if (this.state(at) !== 'open') return 0;
    const r = data!, before = r.soul;
    r.soul = Math.min(RUN_SOUL_MAX, before + RUN_WIN_REWARD);
    r.wins++;
    if (at === 'gate') {
      r.floor++;
      r.done = r.floors[r.floor]?.sets.map(() => 0) ?? [];
    } else r.done[at.set]++;
    save();
    return r.soul - before;
  },
  wins: () => data?.wins ?? 0,
  reset() { data = null; save(); },
};
