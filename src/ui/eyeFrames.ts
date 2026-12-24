// 개안의 눈 장면 번호. 0 금, 1~3 금이 벌어지는 중(이 넷은 코드로 만든다), 4 정면, 5부터 아래·왼쪽 아래·왼쪽… 시계 방향으로 여덟 시선.
export const EYE_SIZE = 32;
export const EYE_PEEK = 1;
export const EYE_FRONT = 4;

/** 금의 높낮이. 가운데 24픽셀에 걸쳐 조금씩 어긋난다. */
const CRACK = [0, 0, 0, 0, 1, 1, 1, 0, 0, 0, -1, -1, 0, 0, 0, 0, 1, 1, 0, 0, 0, -1, -1, -1];
/** 장면마다 금이 가운데에서 위아래로 벌어진 픽셀 수 */
const GAP = [0, 3, 7, 12];

/** 0~3번 장면의 x열에서 벌어진 틈. top·bottom은 어두운 가장자리이고 그 사이로 눈이 보인다. 금이 닿지 않는 열은 null. */
export function crackColumn(frame: number, x: number): { top: number; bottom: number } | null {
  const i = x - (EYE_SIZE - CRACK.length) / 2;
  if (i < 0 || i >= CRACK.length) return null;
  const side = (i + .5) / (CRACK.length / 2) - 1;
  const half = Math.round(GAP[frame] * Math.sqrt(1 - side * side));
  const middle = EYE_SIZE / 2 + CRACK[i];
  return { top: middle - half, bottom: middle + half };
}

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
