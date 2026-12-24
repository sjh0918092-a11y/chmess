// 어둠 속 눈(watchers.ts)의 규칙: 몇 개가 뜨는지, 어디에 뜨는지.

export interface Rect { left: number; top: number; right: number; bottom: number }

/** thinking 악마 차례, waiting 내 차례, lost·won 승부가 난 뒤 */
export type Mood = 'waiting' | 'thinking' | 'lost' | 'won';

/** 내 차례에는 없고 악마 차례에만 뜬다. 영혼이 적을수록 많다. danger는 지면 게임 오버인 판 */
export function watcherCount(mood: Mood, soul: number, danger: boolean): number {
  if (mood === 'won' || mood === 'waiting') return 0;
  const count = danger ? 14 : soul >= 7 ? 5 : soul >= 4 ? 6 : 8;
  return mood === 'lost' ? count + 8 : count;
}

/** 눈의 배율(1~3배)을 고른다. 작은 눈이 많고 큰 눈은 드물다. */
export function pickScale(random: () => number = Math.random): number {
  const r = random();
  return r < .5 ? 1 : r < .85 ? 2 : 3;
}

/** 막힌 곳을 피해 한 변이 size인 네모를 놓을 자리를 무작위로 고른다. 몇 번 해 보고 없으면 null */
export function pickSpot(width: number, height: number, size: number, blocked: readonly Rect[],
  random: () => number = Math.random): { x: number; y: number } | null {
  if (width < size || height < size) return null;
  for (let k = 0; k < 40; k++) {
    const x = Math.floor(random() * (width - size + 1)), y = Math.floor(random() * (height - size + 1));
    if (!overlaps(x, y, size, blocked)) return { x, y };
  }
  return null;
}

export const overlaps = (x: number, y: number, size: number, blocked: readonly Rect[]) =>
  blocked.some((r) => x < r.right && x + size > r.left && y < r.bottom && y + size > r.top);
