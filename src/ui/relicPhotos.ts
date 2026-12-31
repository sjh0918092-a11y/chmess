// 실물 사진에서 딴 유물 그림(art-source/side/relics.py). 사진이 없는 유물은 shopArt.ts의 임시 그림을 쓴다.
import boltUrl from '../assets/relics/looseScrew.webp';
import fuseUrl from '../assets/relics/fuse.webp';
import resistorUrl from '../assets/relics/resistor.webp';
import type { RelicId } from '../run/relics';
import { loadImage, readGray, type Gray } from './grayImage';
import { toneMark } from './side/drum';
import type { Box } from './side/paint';

const URLS: Partial<Record<RelicId, string>> = { looseScrew: boltUrl, fuse: fuseUrl, resistor: resistorUrl };
const photos = new Map<RelicId, Gray>();
export const loadRelicPhotos = () => Promise.all(Object.entries(URLS).map(async ([id, url]) => { photos.set(id as RelicId, readGray(await loadImage(url))); }));
export const relicPhoto = (id: RelicId | null) => (id ? photos.get(id) : undefined);

/** 사진을 size점 네모에 맞게 줄여 (x0, y0)에 찍는다. skip은 비워 둘 자리다 */
export function stampPhoto(marks: Uint8Array, width: number, photo: Gray, x0: number, y0: number, size: number, skip?: Box): Uint8Array {
  const { width: w, height: h, value, alpha } = photo, k = Math.max(w, h) / size, wide = Math.round(w / k), high = Math.round(h / k), left = x0 + Math.round((size - wide) / 2), top = y0 + Math.round((size - high) / 2);
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
    const x = left + i, y = top + j;
    if (x < 0 || x >= width || y < 0 || y * width >= marks.length || (skip && x >= skip.x0 && x < skip.x1 && y >= skip.y0 && y < skip.y1)) continue;
    let sum = 0, cover = 0, n = 0;
    for (let v = Math.floor(j * k); v < Math.min(h, (j + 1) * k); v++) for (let u = Math.floor(i * k); u < Math.min(w, (i + 1) * k); u++) { const a = alpha[v * w + u]; sum += a * value[v * w + u]; cover += a; n++; }
    if (cover > n / 2) marks[y * width + x] = toneMark(sum / cover);
  }
  return marks;
}
