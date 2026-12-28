// 철판을 뒤집는 장치. 철판 끝에서부터 받침 → 굴대의 피니언 → 그 뒤에 물린 크라운 톱니(crown.ts) 순으로 놓는다.
// 자리는 모두 철판을 기준으로 재므로, 철판의 크기가 레벨과 화면마다 달라도 접합부가 철판에 가리지 않는다. 배경의 톱니와는 물리지 않는다.
// 길이의 단위와 좌표는 layout.ts와 같다(y는 위가 +).
import { PINION_TEETH, crownBand } from './crown';

export const SHAFT = .085;
/** 철판 끝에서 받침의 가운데, 피니언의 안쪽 끝, 크라운 톱니의 바깥 둘레까지 */
const TO_BEARING = .11, TO_PINION = .20, TO_WHEEL = .23;

/** 철판의 왼쪽(-1)인지 오른쪽(1)인지 */
export type Side = -1 | 1;
/** 양쪽 크라운 톱니의 잇수 */
export const WHEEL_TEETH = { [-1]: 37, 1: 22 } as Record<Side, number>;

export interface Drive { side: Side; teeth: number; bearing: number; pinion: [number, number]; wheel: number }
/** 끝이 edge인 철판의 한쪽 장치. 값은 모두 가로 자리다 */
export function placeDrive(side: Side, edge: number): Drive {
  const teeth = WHEEL_TEETH[side], { inner, outer } = crownBand(teeth), wheel = edge + side * (TO_WHEEL + outer);
  const a = edge + side * TO_PINION, b = wheel - side * inner;
  return { side, teeth, bearing: edge + side * TO_BEARING, pinion: side < 0 ? [b, a] : [a, b], wheel };
}

/** 굴대와 피니언이 돌아간 각도. 커지면 앞면이 위로 간다. 탭 한 번에 철판과 함께 반 바퀴다 */
export const shaftAngle = (tab: number) => Math.PI * tab;
/** 크라운 톱니가 돌아간 각도. 피니언의 뒷면에 물려 있어 앞면과 반대로 움직인다. 처음에는 골이 피니언의 이를 마주 본다 */
export function wheelAngle({ side, teeth }: Pick<Drive, 'side' | 'teeth'>, tab: number): number {
  return (side < 0 ? 0 : Math.PI) + side * shaftAngle(tab) * PINION_TEETH / teeth;
}
