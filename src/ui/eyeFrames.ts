// 눈 시트(winged-heart/eye.png)의 장면 번호. 0 감은 눈, 1~3 뜨는 중, 4 정면, 5부터 아래·왼쪽 아래·왼쪽… 시계 방향으로 여덟 시선.
export const EYE_SIZE = 32;
export const EYE_CLOSED = 0;
export const EYE_PEEK = 1;
export const EYE_FRONT = 4;

/** 눈에서 (dx, dy)만큼 떨어진 곳을 보는 장면. 가장 가까운 여덟 방향으로 고른다. dy는 아래가 양수. */
export function gazeFrame(dx: number, dy: number): number {
  if (!dx && !dy) return EYE_FRONT;
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); // 0 오른쪽, 2 아래, ±4 왼쪽, -2 위
  return 5 + ((octant + 14) % 8);
}

/** 뜨기 시작한 지 ms 뒤, 새로 뜨는 눈의 장면 */
export const openingFrame = (ms: number) => Math.min(EYE_FRONT, Math.floor(Math.max(0, ms) / 70));
/** 다른 눈은 새 눈이 뜨는 동안 정면을 거쳐 돌아본다. */
export const TURN_START = 140, TURN_END = 280;
