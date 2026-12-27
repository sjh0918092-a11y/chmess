// 해부도가 실린 책장: 누렇게 바랜 가장자리, 옅은 구김, 둘레의 테두리 선. 기계와 같은 점으로 찍는다.
import paperUrl from '../assets/contents/paper-2.webp';
import { h } from './dom';
import { loadImage, readGray, type Gray } from './grayImage';
import { threshold } from './photoBoard';
import { dotGrid } from './side/grid';

/** 책장 끝에서 테두리 선까지(점) */
const FRAME = 10;
const INK = 1, OUTSIDE = 2;

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

/** width×height 점의 책장. (left, top)은 첫 점이 화면의 몇 번째 점인지로, 점무늬는 화면을 따른다 */
export function layPage(width: number, height: number, left: number, top: number, crease: Gray): Uint8Array {
  const out = new Uint8Array(width * height);
  const wear = (k: number, side: number) => Math.round(noise(k / 9, side * 7.3) * 2.2 + noise(k / 2.5, side * 3.1) * .9 - .6);
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) {
    const l = x - wear(y, 1), r = width - 1 - x - wear(y, 2), t = y - wear(x, 3), b = height - 1 - y - wear(x, 4), edge = Math.min(l, r, t, b);
    if (edge < 0) { out[i] = OUTSIDE; continue; }
    if (Math.min(l, b) < 1) { out[i] = INK; continue; } // 빛의 반대쪽 모서리
    if (Math.min(x, y, width - 1 - x, height - 1 - y) === FRAME) { out[i] = INK; continue; }
    const cx = 15 + x / width * (crease.width - 32), cy = 60 + y / height * (crease.height - 122), at = Math.floor(cy) * crease.width + Math.floor(cx);
    const d = crease.value[at] * .26 - .2, near = Math.exp(-edge / 9);
    const stain = Math.max(0, noise(x / 38 + 9, y / 38 + 4) - .62) * Math.exp(-edge / 60);
    if (1.02 + d * (d < 0 ? 4 : 1) - .26 * near - .55 * stain < threshold(x + left, y + top)) out[i] = INK;
  }
  return out;
}

export interface PlatePage { el: HTMLElement; dispose(): void }
/** 스타일이 정한 자리에 깔리는 책장. 좁은 화면에서는 숨는다 */
export function createPlatePage(): PlatePage {
  const el = h('canvas', { class: 'plate-page', width: 1, height: 1, 'aria-hidden': 'true' });
  const holder = h('div', { class: 'plate-holder' }, el);
  let crease: Gray | null = null, drawn = '', frame = 0, disposed = false;
  function paint() {
    frame = 0;
    if (disposed || !crease || !holder.getClientRects().length) return;
    const grid = dotGrid(), b = grid.box(holder), width = b.x1 - b.x0, height = b.y1 - b.y0, at = holder.getBoundingClientRect(), key = JSON.stringify([b, grid.device, at.left, at.top]);
    if (key === drawn || width < 1 || height < 1) return;
    drawn = key;
    const dots = layPage(width, height, b.x0, b.y0, crease), theme = getComputedStyle(holder);
    const rgb = (name: string) => { const v = parseInt(theme.getPropertyValue(name).trim().slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v & 0xff00) | v >> 16) >>> 0; };
    const colors = [rgb('--bg'), rgb('--ink'), 0];
    el.width = width; el.height = height;
    const context = el.getContext('2d')!, image = context.createImageData(width, height), out = new Uint32Array(image.data.buffer);
    for (let i = 0; i < out.length; i++) out[i] = colors[dots[i]];
    context.putImageData(image, 0, 0);
    Object.assign(el.style, { width: `${width * grid.dot}px`, height: `${height * grid.dot}px`, left: `${grid.left + b.x0 * grid.dot - at.left}px`, top: `${grid.top + b.y0 * grid.dot - at.top}px` });
  }
  const repaint = () => { if (!frame && !disposed) frame = requestAnimationFrame(paint); };
  const observer = new ResizeObserver(repaint);
  observer.observe(holder);
  window.addEventListener('resize', repaint);
  void loadImage(paperUrl).then((image) => { crease = readGray(image); repaint(); });
  return { el: holder, dispose() { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('resize', repaint); } };
}
