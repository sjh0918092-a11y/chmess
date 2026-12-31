// 런: 네 층을 내려가며 기계를 이긴다. 층마다 세트를 하나 끝내면 관문이 열리고, 관문을 이기면 아래층으로 간다.
// 영혼이 다하면 끝나고, 다음 런은 새 판으로 첫 층부터 시작한다. 문제집(목차)의 진행 기록과는 따로 저장한다.
import { boardKey, type Board } from './boards';
import { drawFloors, type Floor } from './floors';
import { drawStock, relicOf, resale, type RelicId, type Shop } from './relics';
import { FUSE_COST, RED_BULB_SOUL, REROLL_COST, RESISTOR_CUT, RUN_FAIL_COST, RUN_SLOTS, RUN_SOUL_MAX, RUN_SOUL_START, RUN_SPAR_COST, RUN_WIN_REWARD, SHOP_STOCK, TANK_SOUL } from './rules';

const STORAGE_KEY = 'chmess.run.v3';

/** 층 안의 자리. 세트의 몇 번째 판이거나 관문이다 */
export type Place = { set: number; room: number } | 'gate';

/** 지닌 유물 하나. left는 부품을 앞으로 쓸 수 있는 횟수 */
export interface Item { id: RelicId; left?: number }
/** 유물이 판마다 기억하는 것 */
interface Memory { /** 연습한 횟수 */ spars: number; /** 헐거운 나사: 다음 연습이 공짜인가 */ loose?: boolean; /** 안전핀을 이 판에서 썼는가 */ pinned?: boolean }

export interface Run {
  /** 네 층의 판. 새로고침해도 같은 판이 나오도록 시작할 때 모두 뽑아 둔다 */
  floors: Floor[];
  floor: number;
  /** 지금 층에서 세트마다 이긴 판의 수. 세트의 판은 차례로 열리므로 수만 있으면 된다 */
  done: number[];
  /** 이번 런에서 이긴 판의 수. 거울의 눈이 된다 */
  wins: number;
  soul: number;
  items: Item[];
  shop: Shop;
  /** 깔때기에 모은 영혼 */
  spill: number;
  /** 동전 반환구에 쌓인 공짜 연습 */
  refund: number;
  /** 이 층의 판마다 유물이 기억하는 것. 층을 내려가면 비운다 */
  memory: Record<string, Memory>;
}

export { boardKey };

const newShop = (items: Item[], before?: Shop): Shop => ({ stock: drawStock(SHOP_STOCK, items.map((i) => i.id), before?.stock), freeUsed: false });

const start = (): Run => {
  const floors = drawFloors();
  return { floors, floor: 0, done: floors[0].sets.map(() => 0), wins: 0, soul: RUN_SOUL_START, items: [], shop: newShop([]), spill: 0, refund: 0, memory: {} };
};

function load(): Run | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) as Run | null : null;
    // 가게가 생기기 전에 시작한 런은 빈손으로 이어 간다
    if (saved) return { ...saved, items: saved.items ?? [], shop: saved.shop ?? newShop([]), spill: saved.spill ?? 0, refund: saved.refund ?? 0, memory: saved.memory ?? {} };
  } catch { /* 저장소 사용 불가 */ }
  return null;
}

let data = load();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* 무시 */ }
}

const has = (id: RelicId) => !!data?.items.some((i) => i.id === id);
const soulMax = () => RUN_SOUL_MAX + (has('spareTank') ? TANK_SOUL : 0);
/** 영혼을 얻는다. 넘친 것은 깔때기가 있으면 모으고 없으면 버린다. 실제로 늘어난 양을 돌려준다 */
function gain(r: Run, n: number): number {
  const got = Math.max(0, Math.min(n, soulMax() - r.soul));
  r.soul += got;
  if (has('funnel')) r.spill += n - got;
  return got;
}
const memoryOf = (r: Run, at: Place): Memory => (r.memory[at === 'gate' ? at : `${at.set}-${at.room}`] ??= { spars: 0 });
/** 부품을 한 번 쓴다. 다 쓰면 칸이 빈다 */
function useUp(r: Run, id: RelicId) {
  const item = r.items.find((i) => i.id === id)!;
  item.left = (item.left ?? 1) - 1;
  if (item.left <= 0) r.items.splice(r.items.indexOf(item), 1);
}
/** 이 연습을 공짜로 만드는 것. 저절로 되는 유물을 먼저 쓰고, 써서 없어지는 전표는 마지막에 쓴다 */
function freeSparBy(r: Run, at: Place): RelicId | null {
  const m = memoryOf(r, at);
  if (has('idleGear') && !m.spars) return 'idleGear';
  if (has('looseScrew') && m.loose) return 'looseScrew';
  if (has('coinReturn') && r.refund) return 'coinReturn';
  return has('practiceSlip') ? 'practiceSlip' : null;
}
/** 이 판에서 지면 영혼을 덜 잃게 하는 것 */
function guardBy(r: Run, at: Place): RelicId | null {
  const m = memoryOf(r, at);
  if (has('safetyPin') && !m.spars && !m.pinned) return 'safetyPin';
  return has('fuse') ? 'fuse' : null;
}
const failCost = (r: Run, at: Place) => {
  const by = guardBy(r, at), cost = by === 'fuse' ? FUSE_COST : RUN_FAIL_COST;
  return by === 'safetyPin' ? 0 : has('resistor') ? Math.max(1, cost - RESISTOR_CUT) : cost;
};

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
  soulMax,
  /** 이 판에서 연습하는 값 */
  sparCost: (at: Place) => (freeSparBy(data!, at) ? 0 : RUN_SPAR_COST),
  /** 마지막 영혼은 연습에 낼 수 없다. 연습만 하다가 도전도 못 하고 런이 끝나지 않게 한다 */
  canSpar(at: Place): boolean { const cost = this.sparCost(at); return !cost || data!.soul > cost; },
  paySpar(at: Place): boolean {
    if (!this.canSpar(at)) return false;
    const r = data!, by = freeSparBy(r, at), m = memoryOf(r, at);
    if (!by) r.soul -= RUN_SPAR_COST;
    else if (by === 'looseScrew') m.loose = false;
    else if (by === 'coinReturn') r.refund--;
    else if (by === 'practiceSlip') useUp(r, by);
    m.spars++;
    save();
    return true;
  },
  /** 연습에서 이겼다 */
  wonSpar(at: Place) {
    if (!has('looseScrew')) return;
    memoryOf(data!, at).loose = true;
    save();
  },
  /** 이번 도전에 지면 런이 끝나는가 */
  failEnds: (at: Place) => data!.soul <= failCost(data!, at),
  /** 도전에서 졌다. 판은 그대로 남는다. 잃은 양을 돌려준다 */
  fail(at: Place): number {
    const r = data!, before = r.soul, by = guardBy(r, at);
    r.soul = Math.max(0, before - failCost(r, at));
    if (by === 'safetyPin') memoryOf(r, at).pinned = true;
    if (by === 'fuse') useUp(r, by);
    save();
    return before - r.soul;
  },
  /** 열려 있는 판을 이겼다. 관문이면 아래층으로 내려간다. 받은 양을 돌려준다 */
  win(at: Place): number {
    if (this.state(at) !== 'open') return 0;
    const r = data!, got = gain(r, RUN_WIN_REWARD * (has('redBulb') && r.soul <= RED_BULB_SOUL ? 2 : 1));
    r.wins++;
    if (at === 'gate') {
      r.floor++;
      r.done = r.floors[r.floor]?.sets.map(() => 0) ?? [];
      r.memory = {};
      r.shop = newShop(r.items, r.shop);
    } else r.done[at.set]++;
    save();
    return got;
  },

  // ---------- 가게 ----------
  items: () => data?.items ?? [],
  spill: () => data?.spill ?? 0,
  refund: () => data?.refund ?? 0,
  /** 살 수 없는 까닭. 살 수 있으면 null. 마지막 영혼은 낼 수 없다 */
  cannotBuy(slot: number): 'sold' | 'full' | 'poor' | null {
    const r = this.current(), id = r.shop.stock[slot];
    if (!id) return 'sold';
    if (r.items.length >= RUN_SLOTS) return 'full';
    const due = relicOf(id).price - r.spill;
    return due > 0 && r.soul <= due ? 'poor' : null;
  },
  /** 깔때기에 모은 영혼을 먼저 낸다 */
  buy(slot: number): boolean {
    if (this.cannotBuy(slot)) return false;
    const r = data!, id = r.shop.stock[slot]!, { price, uses } = relicOf(id), spilled = Math.min(r.spill, price);
    r.spill -= spilled;
    r.soul -= price - spilled;
    r.items.push(uses ? { id, left: uses } : { id });
    r.shop.stock[slot] = null;
    save();
    return true;
  },
  /** 비싼 유물은 되팔고 싼 부품은 버린다 */
  drop(index: number) {
    const r = this.current(), item = r.items[index];
    if (!item) return;
    r.items.splice(index, 1);
    if (item.id === 'funnel') r.spill = 0;
    if (item.id === 'coinReturn') r.refund = 0;
    r.soul = Math.min(r.soul, soulMax());
    gain(r, resale(item.id));
    save();
  },
  shopIsNew(): boolean { return !this.current().shop.seen; },
  seeShop() { this.current().shop.seen = true; save(); },
  rerollCost(): number {
    const { shop } = this.current();
    return has('idleLever') && !shop.freeUsed ? 0 : REROLL_COST;
  },
  canReroll(): boolean { const cost = this.rerollCost(); return !cost || data!.soul > cost; },
  reroll(): boolean {
    if (!this.canReroll()) return false;
    const r = data!, cost = this.rerollCost();
    r.soul -= cost;
    if (!cost) r.shop.freeUsed = true;
    if (has('coinReturn')) r.refund++;
    r.shop.stock = newShop(r.items, r.shop).stock; r.shop.seen = true;
    save();
    return true;
  },
  wins: () => data?.wins ?? 0,
  reset() { data = null; save(); },
};
