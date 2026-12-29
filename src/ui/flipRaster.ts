// 원근과 명암을 먼저 계산하고 마지막에 화면에 고정된 점무늬로 찍는다.
import { DISTANCE, flipAngle, outline } from './flipGeometry';
import type { SnapshotArea } from './flipSnapshot';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export interface FlipTexture { width: number; height: number; pixels: Uint32Array }
export interface FlipGrid { dot: number; left: number; top: number }

/** 원래 RGB와 점을 그대로 보관한다. 흐리거나 별도의 두 색으로 바꾸지 않는다. */
export function flipTexture(canvas: HTMLCanvasElement): FlipTexture {
  const { width, height } = canvas, data = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  return { width, height, pixels: new Uint32Array(data.buffer, data.byteOffset, width * height) };
}

/** 그림자는 원래 색을 남긴 점과, 같은 투명도의 어두운 점의 밀도로 만든다. */
export const shadeFlipPixel = (pixel: number, cut: number, brightness: number, dark: number): number => cut < brightness ? pixel : ((pixel & 0xff000000) | (dark & 0xffffff)) >>> 0;

/** 아랫부분의 그늘이 기울수록 위로 퍼지고 정면으로 돌아오면 풀린다. y는 위=0, 아래=1. */
export function flipFaceLight(angle: number, y: number): number {
  const a = angle * Math.PI / 180, tilt = Math.sin(a) ** 2;
  const reach = .2 + .8 * Math.sqrt(tilt), k = Math.max(0, Math.min(1, (y - 1 + reach) / reach));
  return (.3 + .7 * Math.cos(a)) * (1 - .72 * tilt * k * k * (3 - 2 * k));
}

/** 회전한 화면의 점에서 면 위의 세로 위치와 배율을 거꾸로 구한다. */
export function faceAt(y: number, angle: number, height: number, thick: number): { y: number; scale: number } {
  const a = angle * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), d = height * DISTANCE, z = thick / 2;
  const v = (y * (d + z - z * c) + d * z * s) / (d * c + y * s);
  return { y: v, scale: d / (d + z - v * s - z * c) };
}

/** 원래 판의 가로·세로와 굴대 위치를 유지한 채 화면의 점 눈금에 원근 투영한다. */
export function paintFlip(canvas: HTMLCanvasElement, face: FlipTexture, edge: FlipTexture, area: SnapshotArea, thick: number, grid: FlipGrid, tab: number, dark: readonly number[]) {
  const width = area.right - area.left, height = area.bottom - area.top, cx = (area.left + area.right) / 2, cy = (area.top + area.bottom) / 2, angle = flipAngle(tab);
  const corners = outline(angle, width, height, thick), x0 = Math.floor((cx + Math.min(...corners.map(p => p[0])) - grid.left) / grid.dot), y0 = Math.floor((cy + Math.min(...corners.map(p => p[1])) - grid.top) / grid.dot);
  const x1 = Math.ceil((cx + Math.max(...corners.map(p => p[0])) - grid.left) / grid.dot), y1 = Math.ceil((cy + Math.max(...corners.map(p => p[1])) - grid.top) / grid.dot), wide = x1 - x0, high = y1 - y0;
  if (wide < 1 || high < 1) return;
  if (canvas.width !== wide) canvas.width = wide;
  if (canvas.height !== high) canvas.height = high;
  Object.assign(canvas.style, { left: `${grid.left + x0 * grid.dot}px`, top: `${grid.top + y0 * grid.dot}px`, width: `${wide * grid.dot}px`, height: `${high * grid.dot}px` });
  const pen = canvas.getContext('2d')!, image = pen.createImageData(wide, high), out = new Uint32Array(image.data.buffer);
  const ink = (255 << 24 | dark[2] << 16 | dark[1] << 8 | dark[0]) >>> 0;
  function stamp(texture: FlipTexture, x: number, y: number, u: number, v: number, brightness: number) {
    const ix = Math.max(0, Math.min(texture.width - 1, Math.floor(u * texture.width))), iy = Math.max(0, Math.min(texture.height - 1, Math.floor(v * texture.height)));
    const cut = (BAYER[((y + y0) & 3) * 4 + ((x + x0) & 3)] + .5) / 16;
    const pixel = texture.pixels[iy * texture.width + ix];
    if (!(pixel >>> 24)) return;
    out[y * wide + x] = shadeFlipPixel(pixel, cut, brightness, ink);
  }
  const a = Math.PI * tab, s = Math.sin(a), c = Math.cos(a), half = thick / 2, d = height * DISTANCE, end = s >= 0 ? 1 : -1, rim = end * height / 2;
  const edgeLight = (.45 + .55 * Math.abs(s)) * (1 - .45 * s * s);
  for (let y = 0; y < high; y++) {
    const py = grid.top + (y + y0 + .5) * grid.dot - cy, row = faceAt(py, angle, height, thick), faceLight = flipFaceLight(angle, row.y / height + .5);
    // 보는 쪽의 옆면. 앞뒷면이 바뀌어도 두께는 끊기지 않는다.
    const z = (d * rim * c - py * (d + half - rim * s)) / (d * s - py * c), edgeScale = d / (d + half - rim * s - z * c);
    for (let x = 0; x < wide; x++) {
      const px = grid.left + (x + x0 + .5) * grid.dot - cx;
      if (Math.abs(z) <= half && edgeScale > 0 && Math.abs(px / edgeScale) <= width / 2) stamp(edge, x, y, px / edgeScale / width + .5, (-z / end + half) / thick, edgeLight);
      if (Math.abs(row.y) <= height / 2 && row.scale > 0 && Math.abs(px / row.scale) <= width / 2) stamp(face, x, y, px / row.scale / width + .5, row.y / height + .5, faceLight);
    }
  }
  pen.putImageData(image, 0, 0);
}
