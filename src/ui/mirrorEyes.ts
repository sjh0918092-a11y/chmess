// 욕실 거울 속 얼굴에 눈이 나는 자리. 얻은 진리 하나에 눈 하나다.

/** 욕실 사진(1280×720)에서의 중심. big은 두 배 크기로 그린다. */
export interface EyeSpot { x: number; y: number; big: boolean }

const spot = (x: number, y: number, big = false): EyeSpot => ({ x, y, big });
/** 둘이면 평범한 얼굴이 되도록 두 눈부터 나고, 뒤로 갈수록 엉뚱한 곳에 난다. 자리는 늘 같아서 볼 때마다 늘어난 것이 보인다. */
const SPOTS: readonly EyeSpot[] = [
  spot(583, 288, true), spot(697, 288, true), spot(640, 208, true), spot(588, 374, true), spot(692, 380, true),
  spot(560, 213), spot(722, 212), spot(640, 343), spot(640, 434, true), spot(594, 150), spot(686, 150),
  spot(541, 340), spot(738, 337), spot(640, 112), spot(574, 443), spot(706, 445), spot(640, 501),
  spot(596, 492), spot(684, 490), spot(527, 266), spot(753, 264), spot(640, 158),
];
const CYCLOPS = spot(640, 288, true);

/** 진리 n개일 때 눈이 나는 자리. 하나뿐이면 얼굴 한가운데다. */
export const mirrorEyes = (n: number): readonly EyeSpot[] => (n === 1 ? [CYCLOPS] : SPOTS.slice(0, Math.max(0, n)));

/** 다음 눈이 뜨기까지의 시간(ms). 처음은 뜸을 들이고 갈수록 잦아진다. */
export const eyeDelay = (i: number) => Math.max(90, 420 * 0.82 ** i);
