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

/** 자리 하나를 고를 때 견주어 보는 후보 수. 많을수록 고르게 퍼지고, 적을수록 제멋대로다. */
const CANDIDATES = 12;

/**
 * 막힌 곳을 피해 한 변이 size인 네모를 놓을 자리를 고른다. 무작위 후보 가운데 이미 뜬 눈들(중심점 others)에서
 * 가장 먼 곳을 골라 고르게 퍼뜨린다. 자리가 없으면 null
 */
export function pickSpot(width: number, height: number, size: number, blocked: readonly Rect[],
  others: readonly { x: number; y: number }[] = [], random: () => number = Math.random): { x: number; y: number } | null {
  if (width < size || height < size) return null;
  let best: { x: number; y: number } | null = null, farthest = -1, found = 0;
  for (let k = 0; k < CANDIDATES * 8 && found < CANDIDATES; k++) {
    const x = Math.floor(random() * (width - size + 1)), y = Math.floor(random() * (height - size + 1));
    if (overlaps(x, y, size, blocked)) continue;
    found++;
    // 화면 양 끝이 이어진 것으로 보고 잰다. 그냥 재면 눈이 가장자리로 몰린다.
    const near = Math.min(...others.map((o) => {
      const dx = Math.abs(o.x - x - size / 2), dy = Math.abs(o.y - y - size / 2);
      return Math.hypot(Math.min(dx, width - dx), Math.min(dy, height - dy));
    }));
    if (near > farthest) { best = { x, y }; farthest = near; }
  }
  return best;
}

export const overlaps = (x: number, y: number, size: number, blocked: readonly Rect[]) =>
  blocked.some((r) => x < r.right && x + size > r.left && y < r.bottom && y + size > r.top);
