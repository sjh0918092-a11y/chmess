// 골절과 콘의 배경: 길에서 찍은 사진을 인화한 것처럼 흰 테두리를 둘러 판 자리에 놓는다. 사진은 문제집에서는 판마다 정해져 있고, 런에서는 런마다 섞인다.
import roadUrl from '../assets/street/scene-road.webp';
import alleyUrl from '../assets/street/scene-alley.webp';
import storeUrl from '../assets/street/scene-store.webp';
import hallUrl from '../assets/street/scene-hall.webp';
import liftUrl from '../assets/street/scene-lift.webp';
import boardUrl from '../assets/street/scene-board.webp';
import nearUrl from '../assets/street/scene-board-near.webp';
import bedUrl from '../assets/street/scene-bed.webp';
import { h } from '../ui/dom';
import { readGray } from '../ui/grayImage';
import { threshold } from '../ui/photoBoard';
import { dotGrid } from '../ui/side/grid';

/** 엘리베이터는 화분이 하나인 판에만 쓴다 */
const PHOTOS = [alleyUrl, hallUrl, roadUrl, storeUrl];
/** 흰 테두리의 폭(점) */
export const BORDER = 9;
type Rgb = [number, number, number];
/** 화분이나 콘이 바닥에 닿는 자리. 사진의 점으로 적는다 */
export interface Foot { x: number; y: number; half: number; /** 그림자가 왼쪽으로 비키는 거리, 가로와 세로의 반지름. half에 대한 비율이고 적지 않으면 화분의 것이다 */ cast?: [number, number, number] }

export const lift = liftUrl;
/** 체스판의 가로줄. y는 콘 바닥의 높이, x는 칸마다의 한가운데다. 테두리를 뺀 사진에 대한 비율이다 */
export interface Rank { y: number; x: number[] }
/** 찍은 사진의 좌표와 자른 자리 [왼쪽, 위, 한 변]로 적는다 (art-source/street/scene.py의 board, board-near) */
const rank = ([left, top, side]: number[], y: number, x: number[]): Rank => ({ y: (y - top) / side, x: x.map((v) => (v - left) / side) });
const WIDE = [285, 0, 1500], NEAR = [419, 91, 1100], FRONT = [387, 585, 779, 969, 1155, 1341, 1525, 1704], SECOND = [445, 621, 795, 964, 1130, 1296, 1461, 1624];
/** 콘을 세우는 실내. rank가 있으면 한 칸에 하나씩 세우고, 없으면 바닥에 고르게 세운다.
 * 다섯 자리까지는 가까이 자른 사진의 맨 앞줄, 여섯 자리는 넓은 사진의 맨 앞줄, 여덟 자리까지는 둘째 줄에 선다. 더 길면 체스판에 다 서지 못해 복도에 세운다 */
export function roomOf(n: number, seats: number, scenery = 17): { src: string; rank?: Rank; ground?: number } {
  if ((n * scenery) % 9973 % 2 === 1) return { src: bedUrl, ground: .655 };
  if (seats > 8 || (n * scenery) % 9973 % 2 === 0) return { src: hallUrl };
  if (seats <= 5) return { src: nearUrl, rank: rank(NEAR, 949, FRONT) };
  return { src: boardUrl, rank: seats === 6 ? rank(WIDE, 949, FRONT) : rank(WIDE, 882, SECOND) };
}
/** 판의 수(0~9972)와 scenery가 같으면 늘 같은 사진을 쓴다. 문제집의 17은 골절 세 판에 서로 다른 사진이 나오는 수다 */
export const photoOf = (n: number, scenery = 17) => PHOTOS[(n * scenery) % 9973 % PHOTOS.length];

/** floor는 사진의 가장 어두운 밝기. 앞에 놓인 물건이 묻히지 않게 들어 올린다 */
export function createScene(src: string, floor: number) {
  const el = h('canvas', { class: 'bone-scene', width: 1, height: 1, 'aria-hidden': 'true' }), image = new Image();
  image.src = src;

  /** view가 차지한 자리를 기계의 눈금에 맞춰 사진으로 채운다 */
  function draw(view: HTMLElement, feet: Foot[], paper: Rgb, ink: Rgb, white: Rgb) {
    const grid = dotGrid(), b = grid.box(view), W = b.x1 - b.x0, H = b.y1 - b.y0, at = view.getBoundingClientRect();
    if (W <= BORDER * 2 || H <= BORDER * 2) return;
    const w = W - BORDER * 2, hi = H - BORDER * 2, photo = readGray(image, w, hi).value, context = el.getContext('2d')!;
    el.width = W; el.height = H;
    const out = context.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x - BORDER, py = y - BORDER, i = (y * W + x) * 4; let color = white;
      if (px >= 0 && py >= 0 && px < w && py < hi) {
        let tone = floor + (1.04 - floor) * photo[py * w + px];
        // 물건의 그림자. 빛을 등진 왼쪽으로 눕는다
        for (const f of feet) {
          const [shift, wide, tall] = f.cast ?? [.45, 1.5, .3], dx = (x - f.x + f.half * shift) / (f.half * wide), dy = (y - f.y) / (f.half * tall), d = dx * dx + dy * dy;
          if (d < 1) tone *= .15 + .85 * d;
        }
        color = tone > threshold(x, y) ? paper : ink;
      }
      out.data.set(color, i); out.data[i + 3] = 255;
    }
    context.putImageData(out, 0, 0);
    Object.assign(el.style, { width: `${W * grid.dot}px`, height: `${H * grid.dot}px`, left: `${grid.left + b.x0 * grid.dot - at.left}px`, top: `${grid.top + b.y0 * grid.dot - at.top}px` });
  }
  return { el, image, draw };
}
