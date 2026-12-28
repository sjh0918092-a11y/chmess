// 철판을 뒤집는 장치의 배치와 맞물림. 길이의 단위와 좌표는 layout.ts와 같다(y는 위가 +).
//
// 탭의 막대 → 앞 고리 → 고리의 톱니에 겹쳐 붙은 톱니 → 큰 톱니 → 굴대의 피니언 → 철판.
// 탭을 옮기면 막대도 고리도 이 아홉 개만큼 움직이므로, 이가 열여덟 개인 피니언은 꼭 반 바퀴 돈다.
import { CONTACT, RING } from './layout';
import { M, PITCH, TRAVEL, ringAngle } from './shapes';

/** 굴대의 높이: 철판의 한가운데(level.css의 판 자리) */
export const SHAFT_Y = -5.31;
export const PINION_TEETH = 18, PINION = M * PINION_TEETH / 2, SHAFT = .085;

export interface DriveWheel {
  /** 힘을 받는 고리의 톱니(RING의 번호)와 잇수. 고리보다 한 겹 앞에서 돈다 */
  ring: number; teeth: number; x: number;
  /** 철판의 왼쪽(-1)인지 오른쪽(1)인지 */
  side: -1 | 1;
}
const place = (ring: number, teeth: number, side: -1 | 1, x: number): DriveWheel => {
  const [z, rx, ry] = RING[ring], apart = M * (z + teeth) / 2, dy = SHAFT_Y - ry;
  return { ring, teeth, side, x: x < rx ? rx - Math.sqrt(Math.max(0, apart * apart - dy * dy)) : rx };
};
/** 왼쪽 큰 톱니는 고리의 톱니 바로 밑에, 오른쪽은 철판 쪽으로 비켜 놓인다 */
export const DRIVE = [place(42, 37, -1, RING[42][1]), place(19, 22, 1, 10)] as const;
const spin = (i: number) => (i % 2 === CONTACT % 2 ? 1 : -1);

/** 큰 톱니가 돌아간 각도. turn은 앞 고리와 같은 값이다 */
export function wheelAngle({ ring, teeth, x }: DriveWheel, turn: number): number {
  const [z, rx, ry] = RING[ring], dir = Math.atan2(SHAFT_Y - ry, x - rx);
  const start = dir + Math.PI + (z * (dir - ringAngle(ring, 0)) - Math.PI) / teeth;
  return start - spin(ring) * TRAVEL / (M * teeth / 2) * turn;
}
/** 피니언이 돌아간 각도. 커지면 앞면이 위로 간다. 큰 톱니의 이가 피니언의 이 사이로 들어가게 처음 각도를 맞춘다 */
export function pinionAngle(wheel: DriveWheel, turn: number): number {
  const first = wheelAngle(wheel, 0), rim = wheel.side < 0 ? first : Math.PI - first;
  return (rim * M * wheel.teeth / 2 + PITCH / 2) / PINION + Math.PI * turn;
}
/** 피니언과 받침의 가로 자리. 큰 톱니의 이 끝이 피니언에 조금 걸친다 */
export function mounts({ x, teeth, side }: DriveWheel): { pinion: [number, number]; bearing: number } {
  const rim = x - side * M * teeth / 2, order = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a]);
  return { pinion: order(rim + side * .03, rim - side * .25), bearing: rim - side * .34 };
}
