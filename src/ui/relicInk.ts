// 물건 그림: 32×32 점 그림에 잉크가 튄 자국을 더한다. 물건마다 늘 같은 자국이 나온다.
import { relicIds, type RelicId } from '../run/relics';
import type { Sprite } from './sprite';

/** 그림의 한 변과, 잉크가 튀는 자리까지 넣은 한 변(점) */
export const DRAWN = 32, INKED = 44;
const M = (INKED - DRAWN) / 2;
/** 튀는 방울의 수와, 그 가운데 큰 방울의 수 */
const DROPS = 10, BLOTS = 1;
const sprites = import.meta.glob<Sprite>('../assets/relics/*.svg', { query: '?sprite', import: 'default', eager: true });
const inked = new Map<RelicId, Uint8Array>();

/** 잉크가 묻은 그림. INKED×INKED에서 1이 먹이다 */
export function relicInk(id: RelicId): Uint8Array {
  let made = inked.get(id);
  if (!made) inked.set(id, made = ink(id));
  return made;
}
/** 잉크가 튀지 않은 그림 그대로. DRAWN×DRAWN */
export function relicBits(id: RelicId): Uint8Array {
  const bytes = atob(sprites[`../assets/relics/${id}.svg`].bits);
  return Uint8Array.from({ length: DRAWN * DRAWN }, (_, i) => bytes.charCodeAt(i >> 3) >> (i & 7) & 1);
}
function ink(id: RelicId): Uint8Array {
  const bits = relicBits(id), src = new Uint8Array(INKED * INKED);
  for (let y = 0; y < DRAWN; y++) for (let x = 0; x < DRAWN; x++) src[(y + M) * INKED + x + M] = bits[y * DRAWN + x];
  let seed = relicIds.indexOf(id) * 7919 + 17;
  const random = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
  const at = (a: Uint8Array, x: number, y: number) => x >= 0 && y >= 0 && x < INKED && y < INKED ? a[y * INKED + x] : 0;
  const out = src.slice();
  // 튐: 그림의 가장자리 한 점에서 바깥으로 날아간 방울. 멀수록 작다
  const edge: [number, number][] = [];
  for (let y = 0; y < INKED; y++) for (let x = 0; x < INKED; x++) if (at(src, x, y) && !(at(src, x - 1, y) && at(src, x + 1, y) && at(src, x, y - 1) && at(src, x, y + 1))) edge.push([x, y]);
  const near = (x: number, y: number) => { let n = 99; for (const [a, b] of edge) n = Math.min(n, Math.hypot(a - x, b - y)); return n; };
  const heavy = random() * Math.PI * 2; // 많이 튄 쪽
  for (let n = 0, tries = 0; n < DROPS && tries < 900; tries++) {
    const big = n < BLOTS, angle = random() < .6 ? heavy + (random() - .5) * 1.5 : random() * Math.PI * 2, far = 8 + random() * 14;
    const x = Math.round(INKED / 2 + Math.cos(angle) * far), y = Math.round(INKED / 2 + Math.sin(angle) * far), gap = near(x, y);
    if (at(out, x, y) || gap < (big ? 3 : 2) || gap > (big ? 5 : 7) || x < 1 || y < 1 || x > INKED - 3 || y > INKED - 3) continue;
    const spots = big ? [[0, 0], [1, 0], [0, 1], [1, 1], [Math.round(Math.cos(angle)) || 2, Math.round(Math.sin(angle))]] : gap < 4 && random() < .35 ? [[0, 0], [1, 0]] : [[0, 0]];
    for (const [a, b] of spots) if (at(src, x + a, y + b) === 0) out[(y + b) * INKED + x + a] = 1;
    n++;
  }
  return out;
}
