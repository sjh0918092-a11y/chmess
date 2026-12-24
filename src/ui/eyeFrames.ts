// 눈 시트(winged-heart/eye.png)의 장면 번호. 0 감은 눈, 1~3 뜨는 중, 4 정면, 5부터 아래·왼쪽 아래·왼쪽… 시계 방향으로 여덟 시선.
export const EYE_SIZE = 32;
export const EYE_FRONT = 4;

/** 눈에서 (dx, dy)만큼 떨어진 곳을 보는 장면. 가장 가까운 여덟 방향으로 고른다. dy는 아래가 양수. */
export function gazeFrame(dx: number, dy: number): number {
  if (!dx && !dy) return EYE_FRONT;
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); // 0 오른쪽, 2 아래, ±4 왼쪽, -2 위
  return 5 + ((octant + 14) % 8);
}

/** 뜨는 장면 하나의 길이(ms) */
const OPEN_STEP = 50;
/** 뜨기 시작한 지 ms 뒤, 새로 뜨는 눈의 장면 */
export const openingFrame = (ms: number) => Math.min(EYE_FRONT, Math.floor(Math.max(0, ms) / OPEN_STEP));

/** 다른 눈은 새 눈이 조금 뜬 뒤부터 한 방향씩 돌아본다. 반대쪽까지 가장 멀어도 네 걸음이다. */
const TURN_START = 70, TURN_STEP = 40;
export const EYES_SETTLED = Math.max(OPEN_STEP * EYE_FRONT, TURN_START + TURN_STEP * 3);

/** 보던 장면(from)에서 새 장면(to)으로 가까운 쪽을 따라 도는 중의 장면. 정면을 보던 눈은 바로 옮긴다. */
export function turningFrame(from: number, to: number, ms: number): number {
  if (ms < TURN_START) return from;
  if (from === EYE_FRONT || to === EYE_FRONT) return to;
  const away = (to - from + 8) % 8, turn = away > 4 ? away - 8 : away; // 양수는 시계 방향
  const steps = Math.min(Math.abs(turn), Math.floor((ms - TURN_START) / TURN_STEP) + 1);
  return 5 + (from - 5 + Math.sign(turn) * steps + 8) % 8;
}

/** 보던 장면에서 새 장면 쪽으로 한 방향만 돈 장면 */
export const stepGaze = (from: number, to: number) => turningFrame(from, to, TURN_START);
