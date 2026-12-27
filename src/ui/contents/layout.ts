// 목차 기계의 치수와 자리. 길이의 단위는 점(1920×1080에서 2픽셀)이고 y는 아래가 +다.
// 양쪽 벽에 톱니 막대가 붙어 있고, 판의 양옆에 달린 톱니가 그 막대를 타고 굴러 판 전체가 오르내린다.

/** 톱니의 이 크기, 잇수, 반지름, 이 간격 */
export const MODULE = 3, TEETH = 28, RADIUS = MODULE * TEETH / 2, PITCH = Math.PI * MODULE;
/** 한쪽에 달린 톱니끼리의 간격 */
export const WHEEL_STEP = 11 * PITCH;
/** 판의 폭과 쇠테의 폭, 글이 시작하는 여백 */
export const PANEL = 430, RIM = 12, MARGIN = 62;
/** 레벨 한 줄의 높이 */
export const ROW = 30;
/** 종이 한 장의 최대 길이. 장이 늘면 종이가 한 장씩 더 붙는다 */
const SHEET_MAX = 640;
/** 판이 끝까지 갔을 때 화면 끝에서 떨어지는 거리. 맨 위와 맨 아래 레벨도 밝은 자리까지 온다 */
const OVERRUN = 58;

export interface Row { chapter: number; level: number; y: number }
export interface Page {
  height: number;
  title: number;
  /** 장 제목의 자리 */
  heads: number[];
  rows: Row[];
  /** 종이 한 장씩의 [위, 아래] */
  sheets: [number, number][];
  /** 마지막 줄의 자리 */
  end: number;
  /** 판 위 끝에서 잰 톱니의 가운데 */
  wheels: number[];
}

/** 장마다 레벨이 몇 개인지로 판을 짠다 */
export function layoutPage(counts: readonly number[]): Page {
  const title = 34, heads: number[] = [], rows: Row[] = [], breaks: number[] = [];
  let y = title + 62;
  counts.forEach((count, chapter) => {
    heads.push(y); y += 40;
    for (let level = 0; level < count; level++) { rows.push({ chapter, level, y }); y += ROW; }
    breaks.push(y + 7); y += 22;
  });
  const wanted = y + 74;
  const spans = Math.ceil((wanted - 70) / WHEEL_STEP), height = Math.ceil(spans * WHEEL_STEP + 70);
  const end = y + 14 + Math.floor((height - wanted) / 2), bottom = height - RIM - 1;
  // 종이는 장과 장 사이에서만 끊는다
  const sheets: [number, number][] = [];
  let from = RIM + 1;
  for (let i = 1; i < breaks.length; i++) {
    const to = i === breaks.length - 1 ? bottom : breaks[i];
    if (to - from > SHEET_MAX) { sheets.push([from, breaks[i - 1]]); from = breaks[i - 1]; }
  }
  sheets.push([from, bottom]);
  const margin = (height - spans * WHEEL_STEP) / 2;
  return { height, title, heads, rows, sheets, end, wheels: Array.from({ length: spans + 1 }, (_, i) => margin + i * WHEEL_STEP) };
}

/** 톱니 한 바퀴를 나눈 칸 수. 판이 한 점 움직일 때 톱니도 거의 딱 한 칸 돈다(둘레가 263.9점) */
export const TURNS = 264;
/** 막대의 이 하나가 놓인 y. 톱니의 칸과 맞게 PITCH / 2만큼 뺀 값이 정수에서 떨어지는 만큼 민다 */
const HALF_TOOTH = 5;
export const RACK_START = HALF_TOOTH - PITCH / 2;
/** 가운데가 y(정수)인 톱니가 몇 칸 돌아가 있는지. 좌우는 서로 반대로 돈다 */
export const wheelTurn = (side: 'left' | 'right', y: number) => (((side === 'left' ? HALF_TOOTH - y + TURNS / 2 : y - HALF_TOOTH) % TURNS) + TURNS) % TURNS;

/** 판은 늘 이 하나의 폭만큼씩 움직여 선다 */
export const snap = (top: number) => Math.round(top / PITCH) * PITCH;
/** 판 위 끝이 갈 수 있는 [맨 아래로 내렸을 때, 맨 위로 올렸을 때]의 자리 */
export const limits = (page: Page, screen: number): [number, number] => [snap(screen - page.height - OVERRUN), snap(OVERRUN)];
export function settle(page: Page, screen: number, top: number): number {
  const [low, high] = limits(page, screen);
  return Math.min(high, Math.max(low, snap(top)));
}
/** 이 줄이 화면 가운데에 오는 자리 */
export const centerOn = (page: Page, screen: number, row: Row) => settle(page, screen, screen / 2 - row.y - ROW / 2);

/** 가운데가 1이고 화면 끝으로 갈수록 0이 되는 빛. 화면에 고정되어 있고 판만 그 밑을 지나간다 */
export function lightAt(x: number, y: number, width: number, height: number): number {
  const q = (Math.abs((x + .5 - width / 2) / 200) ** 2.6 + Math.abs((y + .5 - height / 2) / (height * .263)) ** 2.6) ** (1 / 2.6);
  const k = Math.min(1, Math.max(0, (q - 1) / 1.2));
  return 1 - k * k * k * (k * (6 * k - 15) + 10);
}

const NUMERALS: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
/** 장 번호. 장 이름은 풀이의 단서가 되므로 화면에 적지 않는다 */
export function roman(n: number): string {
  let text = '';
  for (const [value, letters] of NUMERALS) while (n >= value) { text += letters; n -= value; }
  return text;
}
