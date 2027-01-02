// 런의 숫자를 모두 모아 둔 곳. 밸런스는 여기만 고친다. 정한 까닭은 docs/ROGUELIKE.md에 있다.
// 문제집의 영혼 값(store/progress.ts)과는 따로다.

export const RUN_SOUL_START = 10;
export const RUN_SOUL_MAX = 10;
export const RUN_SPAR_COST = 1;
export const RUN_FAIL_COST = 3;
/** 세트든 관문이든, 어느 층이든 같다 */
export const RUN_WIN_REWARD = 2;

// ---------- 가게와 물건 ----------
/** 비싼 물건과 싼 부품을 합쳐 지닐 수 있는 수 */
export const RUN_SLOTS = 6;
/** 가게에 놓는 물건의 수. 싼 부품과 비싼 물건을 가리지 않고 뽑는다 */
export const SHOP_STOCK = 3;
/** 리롤의 값. 몇 번을 해도 같다 */
export const REROLL_COST = 1;
/** 되팔 때 받는 영혼. 어느 물건이든, 쓰다 남은 소모품이든 같다 */
export const RESALE = 1;
export const TANK_SOUL = 3;
export const RED_BULB_SOUL = 3;
export const FUSE_COST = 1;
/** 저항이 줄이는 양. 다른 물건과 겹쳐도 1은 잃는다 */
export const RESISTOR_CUT = 1;

// ---------- 욕실 거울의 상점 ----------
/** 거울에서 진리로 사는 값. 가게의 값에 곱한다 */
export const MIRROR_RATE = 3;
/** 거울의 물건을 바꾸는 값(진리) */
export const MIRROR_REROLL = 1;

// ---------- 무르기와 직접 쓰는 물건 ----------
/** 태엽이 층마다 주는 무르기와, 겹태엽이 태엽, 계수기, 도전의 끝에 더하는 수 */
export const SPRING_UNDOS = 1, DOUBLE_SPRING = 1;
/** 도전 한 번에 무를 수 있는 횟수. 여러 물건을 모아도 지지 않게 되지는 않는다 */
export const UNDO_LIMIT = 3;
export const TALLY_MAX = 3;
/** 역회전 톱니로 무르는 값 */
export const REVERSE_COST = 1;
export const CIRCUIT_USES = 2, SPARE_USES = 1;
/** 축전지가 더하는 영혼 */
export const CAPACITOR_SOUL = 1;

/** 한 런에 나오는 게임의 종류. 1층의 판과 2층 세트의 판을 더한 수와 같아야 한다 */
export const RUN_KINDS = 10;

/**
 * 이 층까지만 나오는 게임(boards.ts의 kindOf)이나 판(boardKey). 발치는 크게 해도 쉬워서 어려운 층에 내지 않는다.
 * 정사각형 초콜릿은 모양만 보고 풀려서 1층에만 낸다
 */
export const LAST_FLOOR: Record<string, number> = {
  twopiles: 2,
  'run:chomp:{"rows":2,"cols":2}': 1,
  'run:chomp:{"rows":3,"cols":3}': 1,
  'run:chomp:{"rows":4,"cols":4}': 1,
};
/** 이 층부터 나오는 게임(boards.ts의 kindOf). 두 칸 뒤집기는 켜진 칸이 셋만 되어도 첫 층에는 어렵다 */
export const FIRST_FLOOR: Record<string, number> = { 'flips-pair': 2 };

/** 한 런에 숨은 보너스가 0, 1, 2개 나올 확률. 나올 수 있는 층은 bonus로 정하고, 한 층에 하나까지다 */
export const BONUS_ODDS = [0.25, 0.5, 0.25];

export interface FloorPlan {
  /** 세트의 수 */
  setCount: number;
  /** 세트마다 차례로 나올 판의 난이도(1~10) */
  set: number[];
  gate: number;
  /** 숨은 보너스가 섞일 수 있는 층. 처음 보는 게임이 모두 나온 뒤여야 한다 */
  bonus?: boolean;
}

export const floorPlans: FloorPlan[] = [
  { setCount: 1, set: [2, 3, 3], gate: 4 },
  { setCount: 2, set: [4, 4, 5], gate: 6 },
  { setCount: 3, set: [6, 7, 8], gate: 8, bonus: true },
  { setCount: 1, set: [8, 9, 9], gate: 10, bonus: true },
];

/** 한 런에서 이길 수 있는 판의 수. 진리는 이보다 많아지지 않는다 */
export const RUN_BOARDS = floorPlans.reduce((n, { setCount, set }) => n + setCount * set.length + 1, 0);
