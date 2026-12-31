// 유물의 목록과 값. 효과를 만든 것만 적는다. 여기 있는 것만 가게에 나온다. 전체 목록과 정한 까닭은 docs/ROGUELIKE.md에 있다.

/** rare는 비싼 유물(되팔 수 있고 하나만 지닌다), part는 싼 부품(일회용이고 버리기만 한다) */
export type RelicKind = 'rare' | 'part';
export interface Relic { kind: RelicKind; price: number; /** 부품을 몇 번 쓰면 없어지는가 */ uses?: number }

export const relics = {
  idleGear: { kind: 'rare', price: 4 },
  looseScrew: { kind: 'rare', price: 5 },
  safetyPin: { kind: 'rare', price: 5 },
  resistor: { kind: 'rare', price: 4 },
  redBulb: { kind: 'rare', price: 3 },
  spareTank: { kind: 'rare', price: 3 },
  funnel: { kind: 'rare', price: 3 },
  idleLever: { kind: 'rare', price: 2 },
  practiceSlip: { kind: 'part', price: 1, uses: 2 },
  fuse: { kind: 'part', price: 1, uses: 1 },
} as const satisfies Record<string, Relic>;

export type RelicId = keyof typeof relics;
export const relicOf = (id: RelicId): Relic => relics[id];
export const relicIds = Object.keys(relics) as RelicId[];

/** 되팔 때 받는 값. 싼 부품은 못 판다 */
export const resale = (id: RelicId) => (relicOf(id).kind === 'rare' ? Math.floor(relicOf(id).price / 2) : 0);

export interface Shop {
  /** 진열한 것. 팔린 자리는 null이다. 앞의 것들이 싼 부품이고 마지막이 비싼 유물이다 */
  stock: (RelicId | null)[];
  /** 이 층에서 값을 내고 리롤한 횟수 */
  rerolls: number;
  /** 헛도는 레버의 공짜 리롤을 이 층에서 썼는가 */
  freeUsed: boolean;
  /** 이 층에서 상점을 연 적이 있는가. 처음 열 때 드럼이 혼자 돈다 */
  seen?: boolean;
}

/** 싼 부품 parts개와 비싼 유물 하나를 뽑는다. 지닌 유물은 빼고, 방금 진열했던 유물은 다른 것이 있으면 피한다 */
export function drawStock(parts: number, owned: RelicId[], before: (RelicId | null)[] = [], random = Math.random): (RelicId | null)[] {
  const pick = (from: RelicId[]) => from[Math.floor(random() * from.length)] ?? null;
  const cheap = relicIds.filter((id) => relicOf(id).kind === 'part'), rare = relicIds.filter((id) => relicOf(id).kind === 'rare' && !owned.includes(id));
  const stock: (RelicId | null)[] = [];
  for (let i = 0; i < parts; i++) stock.push(pick(cheap.filter((id) => !stock.includes(id))));
  const fresh = rare.filter((id) => !before.includes(id));
  return [...stock, pick(fresh.length ? fresh : rare)];
}
