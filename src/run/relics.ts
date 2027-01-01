// 유물의 목록과 값. 효과를 만든 것만 적는다. 여기 있는 것만 가게에 나온다. 전체 목록과 정한 까닭은 docs/ROGUELIKE.md에 있다.

/** rare는 비싼 유물(되팔 수 있고 하나만 지닌다), part는 싼 부품(일회용이고 버리기만 한다) */
export type RelicKind = 'rare' | 'part';
/** 유물을 눌러서 하는 일. 없으면 지니기만 해도 듣는다 */
export type RelicAct = 'undo' | 'mark' | 'preview' | 'lamp' | 'pass' | 'records' | 'crank' | 'reply' | 'swap';
export interface Relic {
  kind: RelicKind; price: number;
  /** 쓰면 없어지는 것을 몇 번 쓸 수 있는가 */
  uses?: number;
  act?: RelicAct;
  /** 이 가운데 하나를 지녀야 진열한다. 혼자서는 쓸모가 없는 것이다 */
  needs?: readonly string[];
}
const UNDOERS = ['mainspring', 'reverseGear', 'punchCard', 'tally'] as const;

export const relics = {
  idleGear: { kind: 'rare', price: 4 },
  looseScrew: { kind: 'rare', price: 5 },
  safetyPin: { kind: 'rare', price: 5 },
  resistor: { kind: 'rare', price: 4 },
  redBulb: { kind: 'rare', price: 3 },
  spareTank: { kind: 'rare', price: 3 },
  funnel: { kind: 'rare', price: 3 },
  idleLever: { kind: 'rare', price: 2 },
  slipPrinter: { kind: 'rare', price: 4 },
  coinReturn: { kind: 'rare', price: 9, needs: ['coin'] },
  punchCard: { kind: 'rare', price: 4, act: 'undo' },
  clutch: { kind: 'rare', price: 2, act: 'pass' },
  capacitor: { kind: 'rare', price: 3 },
  tally: { kind: 'rare', price: 4, act: 'undo' },
  magnifier: { kind: 'rare', price: 4 },
  blueprint: { kind: 'rare', price: 2, act: 'records' },
  bookmark: { kind: 'rare', price: 4, act: 'mark' },
  mockCircuit: { kind: 'rare', price: 3, act: 'reply' },
  coin: { kind: 'rare', price: 8, uses: 1, act: 'pass' },
  crank: { kind: 'rare', price: 4, uses: 1, act: 'crank' },
  mainspring: { kind: 'rare', price: 3, act: 'undo' },
  doubleSpring: { kind: 'rare', price: 3, needs: ['mainspring', 'tally'] },
  reverseGear: { kind: 'rare', price: 4, act: 'undo' },
  longSpring: { kind: 'rare', price: 4, needs: UNDOERS },
  pilotLamp: { kind: 'rare', price: 5, needs: UNDOERS },
  forecast: { kind: 'rare', price: 4, act: 'preview' },
  spareParts: { kind: 'rare', price: 3, act: 'swap' },
  springBit: { kind: 'part', price: 1, uses: 1, act: 'undo' },
  threadMark: { kind: 'part', price: 1, uses: 1, act: 'mark' },
  circuitBit: { kind: 'part', price: 1, uses: 1, act: 'reply' },
  signalBit: { kind: 'part', price: 1, uses: 1, act: 'preview' },
  flickerBulb: { kind: 'part', price: 2, uses: 1, act: 'lamp' },
  practiceSlip: { kind: 'part', price: 1, uses: 2 },
  fuse: { kind: 'part', price: 1, uses: 1 },
} as const satisfies Record<string, Relic>;

export type RelicId = keyof typeof relics;
export const relicOf = (id: RelicId): Relic => relics[id];
export const relicIds = Object.keys(relics) as RelicId[];

/** 되팔 때 받는 값. 싼 부품은 못 판다 */
export const resale = (id: RelicId) => (relicOf(id).kind === 'rare' ? Math.floor(relicOf(id).price / 2) : 0);

export interface Shop {
  /** 진열한 것. 팔린 자리는 null이다 */
  stock: (RelicId | null)[];
  /** 헛도는 레버의 공짜 리롤을 이 층에서 썼는가 */
  freeUsed: boolean;
  /** 이 층에서 상점을 연 적이 있는가. 처음 열 때 드럼이 혼자 돈다 */
  seen?: boolean;
}

/** 싼 부품과 비싼 유물을 가리지 않고 서로 다른 것 count개를 뽑는다. 지닌 비싼 유물과 짝이 없는 유물은 빼고, 방금 진열했던 것은 다른 것이 있으면 피한다 */
export function drawStock(count: number, owned: RelicId[], before: (RelicId | null)[] = [], random = Math.random): (RelicId | null)[] {
  const stock: (RelicId | null)[] = [], pool = relicIds.filter((id) => { const { kind, needs } = relicOf(id); return (kind === 'part' || !owned.includes(id)) && (!needs || owned.some((has) => needs.includes(has))); });
  for (let i = 0; i < count; i++) {
    const left = pool.filter((id) => !stock.includes(id)), fresh = left.filter((id) => !before.includes(id)), from = fresh.length ? fresh : left;
    stock.push(from[Math.floor(random() * from.length)] ?? null);
  }
  return stock;
}
