// 런: 네 층을 내려가며 기계를 이긴다. 층마다 세트를 하나 끝내면 관문이 열리고, 관문을 이기면 아래층으로 간다.
// 영혼이 다하면 끝나고, 다음 런은 새 판으로 첫 층부터 시작한다. 문제집(목차)의 진행 기록과는 따로 저장한다.
import { boardKey, type Board } from './boards';
import { drawFloors, spareBoard, type Floor } from './floors';
import { drawStock, relicOf, type RelicId, type Shop } from './relics';
import { CAPACITOR_SOUL, CIRCUIT_USES, DOUBLE_SPRING, FUSE_COST, MIRROR_RATE, MIRROR_REROLL, RED_BULB_SOUL, REROLL_COST, RESALE, RESISTOR_CUT, REVERSE_COST, RUN_BOARDS, RUN_FAIL_COST, RUN_SLOTS, RUN_SOUL_MAX, RUN_SOUL_START, RUN_SPAR_COST, RUN_WIN_REWARD, SHOP_STOCK, SPARE_USES, SPRING_UNDOS, TALLY_MAX, TANK_SOUL, UNDO_LIMIT } from './rules';

const STORAGE_KEY = 'chmess.run.v3';

/** 층 안의 자리. 세트의 몇 번째 판이거나 관문이다 */
export type Place = { set: number; room: number } | 'gate';

/** 지닌 물건 하나. left는 부품을 앞으로 쓸 수 있는 횟수 */
export interface Item { id: RelicId; left?: number }
/** 물건이 판마다 기억하는 것 */
interface Memory { /** 연습한 횟수 */ spars: number; /** M6 볼트: 다음 연습이 공짜인가 */ loose?: boolean; /** 안전핀을 이 판에서 썼는가 */ pinned?: boolean; /** 연습에서 이겼는가 */ beaten?: boolean; /** 도전한 적이 있는가 */ dared?: boolean }

export interface Run {
  /** 네 층의 판. 새로고침해도 같은 판이 나오도록 시작할 때 모두 뽑아 둔다 */
  floors: Floor[];
  /** 배경 사진을 섞는 수(1~9972). 런마다 달라서 같은 판도 다른 사진 앞에 놓인다 */
  scenery: number;
  floor: number;
  /** 지금 층에서 세트마다 이긴 판의 수. 세트의 판은 차례로 열리므로 수만 있으면 된다 */
  done: number[];
  /** 이번 런에서 이긴 판의 수. 런이 끝나면 거울에서 쓸 진리가 된다 */
  wins: number;
  soul: number;
  items: Item[];
  shop: Shop;
  /** 깔때기에 모은 영혼 */
  spill: number;
  /** 동전 반환구에 쌓인 공짜 연습 */
  refund: number;
  /** 계수기에 저장한 무르기 */
  tally: number;
  /** 층마다 몇 번씩 쓰는 물건을 이 층에서 쓴 횟수 */
  used: Partial<Record<RelicId, number>>;
  /** 이 층의 판마다 물건이 기억하는 것. 층을 내려가면 비운다 */
  memory: Record<string, Memory>;
  /** 런이 끝난 뒤 욕실 거울의 상점. 처음 들여다볼 때 생기고, 새 런을 시작하면 산 것만 남는다 */
  mirror?: Mirror;
}
interface Mirror { truth: number; stock: (RelicId | null)[]; bought: RelicId[] }

export { boardKey };

const newShop = (items: Item[], before?: Shop): Shop => ({ stock: drawStock(SHOP_STOCK, items.map((i) => i.id), before?.stock), freeUsed: false });

const newScenery = () => 1 + Math.floor(Math.random() * 9972);

const itemOf = (id: RelicId): Item => { const { uses } = relicOf(id); return uses ? { id, left: uses } : { id }; };
/** 지난 런이 끝나고 거울에서 산 것을 지니고 시작한다. 쓰지 않은 진리는 사라진다 */
const start = (bought: RelicId[] = []): Run => {
  const floors = drawFloors(), items = bought.map(itemOf);
  return { floors, scenery: newScenery(), floor: 0, done: floors[0].sets.map(() => 0), wins: 0, soul: RUN_SOUL_START, items, shop: newShop(items), spill: 0, refund: 0, tally: 0, used: {}, memory: {} };
};

function load(): Run | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) as Run | null : null;
    // 가게가 생기기 전에 시작한 런은 빈손으로 이어 간다
    if (saved) return { ...saved, scenery: saved.scenery ?? newScenery(), items: saved.items ?? [], shop: saved.shop ?? newShop([]), spill: saved.spill ?? 0, refund: saved.refund ?? 0, tally: saved.tally ?? 0, used: saved.used ?? {}, memory: saved.memory ?? {} };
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
/** 이 연습을 공짜로 만드는 것. 저절로 되는 물건을 먼저 쓰고, 써서 없어지는 전표는 마지막에 쓴다 */
function freeSparBy(r: Run, at: Place): RelicId | null {
  const m = memoryOf(r, at);
  if (has('idleGear') && !m.spars) return 'idleGear';
  if (has('looseScrew') && m.loose) return 'looseScrew';
  if (has('slipPrinter') && r.refund) return 'slipPrinter';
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

/** 도전이나 연습 한 판 동안 쓴 횟수와 무른 횟수. 판마다 새로 센다 */
let round: { used: Partial<Record<RelicId, number>>; undos: number } = { used: {}, undos: 0 };
const extra = () => (has('doubleSpring') ? DOUBLE_SPRING : 0);
const COUNTED: readonly RelicId[] = ['mainspring', 'punchCard', 'tally', 'springBit'];
/** 이 물건을 지금 몇 번 더 쓸 수 있는가. 쓸 자리인지는 화면이 본다 */
function charges(r: Run, id: RelicId, at: Place): number {
  if (!has(id)) return 0;
  const once = 1 - (round.used[id] ?? 0), perFloor = (n: number) => Math.max(0, n - (r.used[id] ?? 0));
  switch (id) {
    case 'mainspring': return perFloor(SPRING_UNDOS + extra());
    case 'mockCircuit': return perFloor(CIRCUIT_USES);
    case 'spareParts': return memoryOf(r, at).dared ? 0 : perFloor(SPARE_USES);
    case 'tally': return r.tally;
    case 'punchCard': return memoryOf(r, at).beaten ? once : 0;
    case 'reverseGear': return r.soul > REVERSE_COST && !COUNTED.some((other) => charges(r, other, at)) ? once : 0;
    case 'coin': return has('coinReturn') ? once : 1;
    case 'clutch': case 'bookmark': case 'forecast': return once;
    default: return r.items.filter((i) => i.id === id).reduce((n, i) => n + (i.left ?? 1), 0);
  }
}

const mirrorStock = (owned: RelicId[], before?: (RelicId | null)[]) => drawStock(SHOP_STOCK, owned, before, Math.random, RUN_BOARDS / MIRROR_RATE);
/** 끝난 런의 거울. 런이 끝나지 않았으면 없다 */
function mirrorOf(): Mirror | null {
  if (!data || alive(data)) return null;
  if (!data.mirror) { data.mirror = { truth: data.wins, stock: mirrorStock([]), bought: [] }; save(); }
  return data.mirror;
}

const alive = (r: Run | null): boolean => !!r && r.soul > 0 && !!r.floors[r.floor];

export const run = {
  /** 이어서 할 런이 있는가 */
  active: () => alive(data),
  /** 지금 런. 없거나 끝났으면 새로 시작한다 */
  current(): Run {
    if (!alive(data)) { data = start(data?.mirror?.bought); save(); }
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
    else if (by === 'slipPrinter') r.refund--;
    else if (by === 'practiceSlip') useUp(r, by);
    m.spars++;
    save();
    return true;
  },
  /** 연습에서 이겼다 */
  wonSpar(at: Place) {
    const m = memoryOf(data!, at);
    m.beaten = true;
    if (has('looseScrew')) m.loose = true;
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
    const r = data!, m = memoryOf(r, at);
    const got = gain(r, RUN_WIN_REWARD * (has('redBulb') && r.soul <= RED_BULB_SOUL ? 2 : 1) + (has('capacitor') && m.beaten ? CAPACITOR_SOUL : 0));
    if (has('tally') && !m.spars) r.tally = Math.min(TALLY_MAX + extra(), r.tally + 1);
    r.wins++;
    if (at === 'gate') {
      r.floor++;
      r.done = r.floors[r.floor]?.sets.map(() => 0) ?? [];
      r.memory = {}; r.used = {};
      r.shop = newShop(r.items, r.shop);
    } else r.done[at.set]++;
    save();
    return got;
  },

  // ---------- 직접 쓰는 물건 ----------
  /** 연습이나 도전을 새로 시작한다 */
  startRound() { round = { used: {}, undos: 0 }; },
  dare(at: Place) { this.startRound(); memoryOf(data!, at).dared = true; save(); },
  owns: has,
  dared: (at: Place) => !!memoryOf(data!, at).dared,
  charges: (id: RelicId, at: Place) => charges(data!, id, at),
  undosLeft: () => Math.max(0, UNDO_LIMIT + extra() - round.undos),
  /** 물건을 한 번 쓴다 */
  spend(id: RelicId, at: Place): boolean {
    const r = data!, { act, uses } = relicOf(id);
    if (!charges(r, id, at) || (act === 'undo' && !this.undosLeft())) return false;
    if (act === 'undo') round.undos++;
    if (uses && !(id === 'coin' && has('coinReturn'))) useUp(r, id);
    else if (id === 'tally') r.tally--;
    else if (id === 'mainspring' || id === 'mockCircuit' || id === 'spareParts') r.used[id] = (r.used[id] ?? 0) + 1;
    else round.used[id] = (round.used[id] ?? 0) + 1;
    if (id === 'reverseGear') r.soul -= REVERSE_COST;
    save();
    return true;
  },
  /** 교체 부품: 아직 도전하지 않은 판을 다른 게임으로 바꾼다 */
  swapBoard(at: Place): boolean {
    const r = data!, old = this.board(at), floor = r.floors[r.floor], next = old && charges(r, 'spareParts', at) ? spareBoard(r.floors, r.floor, old) : undefined;
    if (!next || !this.spend('spareParts', at)) return false;
    if (at === 'gate') floor.gate = next; else floor.sets[at.set][at.room] = next;
    delete r.memory[at === 'gate' ? at : `${at.set}-${at.room}`];
    save();
    return true;
  },

  // ---------- 가게 ----------
  items: () => data?.items ?? [],
  spill: () => data?.spill ?? 0,
  refund: () => data?.refund ?? 0,
  tally: () => data?.tally ?? 0,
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
    const r = data!, id = r.shop.stock[slot]!, { price } = relicOf(id), spilled = Math.min(r.spill, price);
    r.spill -= spilled;
    r.soul -= price - spilled;
    r.items.push(itemOf(id));
    r.shop.stock[slot] = null;
    save();
    return true;
  },
  /** 물건을 되판다 */
  drop(index: number) {
    const r = this.current(), item = r.items[index];
    if (!item) return;
    r.items.splice(index, 1);
    if (item.id === 'funnel') r.spill = 0;
    if (item.id === 'slipPrinter') r.refund = 0;
    if (item.id === 'tally') r.tally = 0;
    r.tally = Math.min(r.tally, TALLY_MAX + extra());
    r.soul = Math.min(r.soul, soulMax());
    gain(r, RESALE);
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
    if (has('slipPrinter')) r.refund++;
    r.shop.stock = newShop(r.items, r.shop).stock; r.shop.seen = true;
    save();
    return true;
  },

  // ---------- 욕실 거울의 상점: 런이 끝난 뒤, 이긴 판의 수(진리)로 다음 런에 지닐 것을 산다 ----------
  mirror: {
    truth: () => mirrorOf()?.truth ?? 0,
    stock: () => mirrorOf()?.stock ?? [],
    price: (id: RelicId) => relicOf(id).price * MIRROR_RATE,
    cannotBuy(slot: number): 'sold' | 'full' | 'poor' | null {
      const m = mirrorOf(), id = m?.stock[slot];
      if (!m || !id) return 'sold';
      return m.bought.length >= RUN_SLOTS ? 'full' : this.price(id) > m.truth ? 'poor' : null;
    },
    buy(slot: number): boolean {
      if (this.cannotBuy(slot)) return false;
      const m = mirrorOf()!, id = m.stock[slot]!;
      m.truth -= this.price(id);
      m.bought.push(id);
      m.stock[slot] = null;
      save();
      return true;
    },
    canReroll: () => (mirrorOf()?.truth ?? 0) >= MIRROR_REROLL,
    reroll(): boolean {
      if (!this.canReroll()) return false;
      const m = mirrorOf()!;
      m.truth -= MIRROR_REROLL;
      m.stock = mirrorStock(m.bought, m.stock);
      save();
      return true;
    },
  },
  wins: () => data?.wins ?? 0,
  reset() { data = null; save(); },
};
