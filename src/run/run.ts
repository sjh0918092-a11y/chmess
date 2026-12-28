// 런: 위층에서 아래층으로 내려가며 판마다 악마를 이긴다. 영혼이 다하면 끝나고, 다음 런은 새 판으로 처음부터 시작한다.
// 문제집(목차)의 진행 기록과는 따로 저장한다.
import { SOUL_CLEAR_REWARD, SOUL_FAIL_COST, SOUL_MAX, SOUL_MIN, SOUL_SPAR_COST, SOUL_START } from '../store/progress';
import { drawFloor, floors, type Board } from './floors';

const STORAGE_KEY = 'chmess.run.v1';

export interface Run {
  /** 층마다의 판. 새로고침해도 같은 판이 나오도록 시작할 때 모두 뽑아 둔다 */
  floors: Board[][];
  floor: number;
  room: number;
  soul: number;
}
interface Saved {
  run: Run | null;
  /** 이겨 본 판. 런이 끝나도 남고, 진리의 수가 된다 */
  won: string[];
}

export const boardKey = (b: Board) => `run:${b.family}:${JSON.stringify(b.params)}`;

const empty = (): Saved => ({ run: null, won: [] });

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...empty(), ...JSON.parse(raw) as Partial<Saved> };
  } catch { /* 저장소 사용 불가 */ }
  return empty();
}

let data = load();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* 무시 */ }
}

const alive = (r: Run | null): r is Run => !!r && r.soul > SOUL_MIN && !!r.floors[r.floor]?.[r.room];

export const run = {
  /** 이어서 할 런이 있는가 */
  active: () => alive(data.run),
  /** 지금 런. 없거나 끝났으면 새로 시작한다 */
  current(): Run {
    if (!alive(data.run)) {
      data.run = { floors: floors.map((_, i) => drawFloor(i)), floor: 0, room: 0, soul: SOUL_START };
      save();
    }
    return data.run!;
  },
  board(): Board { const r = this.current(); return r.floors[r.floor][r.room]; },
  soul: () => data.run?.soul ?? SOUL_START,
  /** 마지막 영혼은 연습에 낼 수 없다. 연습만 하다가 도전도 못 하고 런이 끝나지 않게 한다 */
  canSpar: () => (data.run?.soul ?? 0) > SOUL_SPAR_COST,
  paySpar(): boolean {
    if (!this.canSpar()) return false;
    data.run!.soul -= SOUL_SPAR_COST;
    save();
    return true;
  },
  /** 이번 도전에 지면 런이 끝나는가 */
  failEnds: () => (data.run?.soul ?? 0) - SOUL_FAIL_COST <= SOUL_MIN,
  /** 도전에서 졌다. 판은 그대로 남는다. 잃은 양을 돌려준다 */
  fail(): number {
    const r = data.run!, before = r.soul;
    r.soul = Math.max(SOUL_MIN, before - SOUL_FAIL_COST);
    save();
    return before - r.soul;
  },
  /** 이겼다. 다음 판으로 나아간다. 받은 양을 돌려준다 */
  win(): number {
    const r = data.run!, before = r.soul, key = boardKey(r.floors[r.floor][r.room]);
    if (!data.won.includes(key)) data.won.push(key);
    r.soul = Math.min(SOUL_MAX, before + SOUL_CLEAR_REWARD);
    if (++r.room >= r.floors[r.floor].length) { r.room = 0; r.floor++; }
    save();
    return r.soul - before;
  },
  /** 처음의 하나와, 지금까지 이겨 본 서로 다른 판의 수 */
  truth: () => 1 + data.won.length,
  reset() { data = empty(); save(); },
};
