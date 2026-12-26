// 욕실 거울 앞에서 눈이 나는 자리. 얻은 진리 하나에 눈 하나다.
// 얼굴에는 몇 개만 나고, 넘치는 눈은 거울 속 등 뒤로, 그다음은 거울 밖 욕실로 번진다. 자리는 볼 때마다 다르다.

/** 욕실 사진(1280×720)에서의 중심. big은 두 배 크기로 그린다. */
export interface EyeSpot { x: number; y: number; big: boolean }
type Area = (x: number, y: number) => boolean;
type Box = readonly [left: number, top: number, right: number, bottom: number];

/** 얼굴과 등 뒤에 나는 눈의 최대 개수. 나머지는 거울 밖 */
export const ON_FACE = 7, BEHIND = 12;
/** 얼굴에서 크게 나는 눈의 수. 나머지는 작다. */
const BIG = 3;
/** 자리를 잡을 때 쓰는 눈의 반지름 */
export const RADIUS = { big: 22, small: 14 };

/** 앞머리와 옆머리에 가리지 않은 얼굴 */
export const onFace: Area = (x, y) => ((x - 640) / 96) ** 2 + ((y - 291) / 94) ** 2 < 1;
const within = (boxes: readonly Box[]): Area => (x, y) => boxes.some(([l, t, r, b]) => x >= l && x <= r && y >= t && y <= b);
/** 거울 속에서 사람 뒤로 보이는 벽과 문 */
const BEHIND_BOXES: readonly Box[] = [[790, 0, 930, 400], [352, 0, 440, 415]];
/** 거울 밖의 벽과 수납장 */
const ROOM_BOXES: readonly Box[] = [[975, 10, 1270, 700], [10, 10, 160, 350], [255, 10, 320, 530]];
export const isBehind = within(BEHIND_BOXES), isOutside = within(ROOM_BOXES);

/** area 안에서 다른 눈과 가장 멀리 떨어진 자리를 고른다. 테두리에 걸치지 않게 반지름만큼 안쪽에 둔다. */
function place(taken: readonly EyeSpot[], big: boolean, area: Area, [l, t, r, b]: Box, random: () => number): EyeSpot {
  const size = big ? RADIUS.big : RADIUS.small;
  let best: EyeSpot | null = null, room = -Infinity;
  for (let tries = 0, found = 0; found < 150 && tries < 6000; tries++) {
    const x = Math.round(l + random() * (r - l)), y = Math.round(t + random() * (b - t));
    if (![[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]].every(([dx, dy]) => area(x + dx, y + dy))) continue;
    found++;
    const gap = Math.min(200, ...taken.map((o) => Math.hypot(o.x - x, o.y - y) - size - (o.big ? RADIUS.big : RADIUS.small)));
    if (gap > room) { room = gap; best = { x, y, big }; }
  }
  return best!;
}

/** 진리 n개일 때 눈이 나는 자리. 나는 순서대로다. */
export function mirrorEyes(n: number, random: () => number = Math.random): EyeSpot[] {
  const spots: EyeSpot[] = [];
  for (let i = 0; i < n; i++) {
    if (i < ON_FACE) spots.push(place(spots, i < BIG, onFace, [544, 197, 736, 385], random));
    else if (i < ON_FACE + BEHIND) spots.push(place(spots, false, isBehind, [352, 0, 930, 415], random));
    else spots.push(place(spots, i % 7 === 5, isOutside, [10, 10, 1270, 700], random));
  }
  return spots;
}

/** 모든 눈이 뜨는 데 걸리는 시간의 상한(ms) */
const ALL_OPEN = 4000;
/** 눈 n개에서, 하나가 뜬 뒤 다음 눈이 뜨기까지의 시간(ms). 처음은 뜸을 들이고 갈수록 잦아진다. */
export function eyeDelays(n: number): number[] {
  const delays = Array.from({ length: Math.max(0, n - 1) }, (_, i) => Math.max(90, 420 * 0.82 ** i));
  const total = delays.reduce((sum, d) => sum + d, 0);
  return total > ALL_OPEN ? delays.map((d) => d * ALL_OPEN / total) : delays;
}
