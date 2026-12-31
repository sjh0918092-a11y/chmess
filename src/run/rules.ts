// 런의 숫자를 모두 모아 둔 곳. 밸런스는 여기만 고친다. 정한 까닭은 docs/ROGUELIKE.md에 있다.
// 문제집의 영혼 값(store/progress.ts)과는 따로다.

export const RUN_SOUL_START = 10;
export const RUN_SOUL_MAX = 10;
export const RUN_SPAR_COST = 1;
export const RUN_FAIL_COST = 3;

/** 한 자리에 나올 판의 난이도(1~10)와 처음 이겼을 때 받는 영혼 */
export interface Slot { difficulty: number; reward: number }
export interface FloorPlan {
  /** 세트의 수. 세트는 모두 sets의 자리대로 채운다 */
  setCount: number;
  set: Slot[];
  gate: Slot;
}

const slot = (difficulty: number, reward: number): Slot => ({ difficulty, reward });

export const floorPlans: FloorPlan[] = [
  { setCount: 1, set: [slot(1, 1), slot(1, 1), slot(2, 1)], gate: slot(3, 2) },
  { setCount: 2, set: [slot(3, 1), slot(3, 1), slot(4, 2)], gate: slot(5, 2) },
  { setCount: 3, set: [slot(5, 1), slot(6, 2), slot(7, 2)], gate: slot(7, 3) },
  { setCount: 1, set: [slot(7, 2), slot(8, 3), slot(9, 3)], gate: slot(10, 0) },
];
