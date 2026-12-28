// 철판을 뒤집는 장치. 철판 끝에서부터 받침 → 굴대의 피니언 → 큰 톱니 순으로 놓는다.
// 자리는 모두 철판을 기준으로 재므로, 철판의 크기가 레벨과 화면마다 달라도 접합부가 철판에 가리지 않는다. 배경의 톱니와는 물리지 않는다.
// 길이의 단위와 좌표는 layout.ts와 같다(y는 위가 +).
import { M, PITCH } from './shapes';

export const PINION_TEETH = 18, PINION = M * PINION_TEETH / 2, SHAFT = .085;
/** 철판 끝에서 받침의 가운데, 피니언의 안쪽 끝, 큰 톱니의 피치선까지 */
const TO_BEARING = .11, TO_PINION = .20, TO_RIM = .45;
/** 큰 톱니의 이 끝이 피니언에 걸치는 폭 */
const LAP = .03;

/** 철판의 왼쪽(-1)인지 오른쪽(1)인지 */
export type Side = -1 | 1;
/** 양쪽 큰 톱니의 잇수 */
export const WHEEL_TEETH = { [-1]: 37, 1: 22 } as Record<Side, number>;

export interface Drive { side: Side; teeth: number; bearing: number; pinion: [number, number]; wheel: number }
/** 끝이 edge인 철판의 한쪽 장치. 값은 모두 가로 자리다 */
export function placeDrive(side: Side, edge: number): Drive {
  const teeth = WHEEL_TEETH[side], a = edge + side * TO_PINION, b = edge + side * (TO_RIM + LAP);
  return { side, teeth, bearing: edge + side * TO_BEARING, pinion: side < 0 ? [b, a] : [a, b], wheel: edge + side * (TO_RIM + M * teeth / 2) };
}

/** 굴대와 피니언이 돌아간 각도. 커지면 앞면이 위로 간다. 탭 한 번에 철판과 함께 반 바퀴다 */
export const shaftAngle = (tab: number) => Math.PI * tab;
/** 큰 톱니가 돌아간 각도. 피니언의 앞면에 물려 있다 */
export function wheelAngle({ side, teeth }: Pick<Drive, 'side' | 'teeth'>, tab: number): number {
  const turned = (PITCH / 2 + shaftAngle(tab) * PINION) / (M * teeth / 2);
  return side < 0 ? turned : Math.PI - turned;
}
