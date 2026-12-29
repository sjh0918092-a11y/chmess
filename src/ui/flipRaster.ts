// 원근과 명암을 먼저 계산하고 마지막에 화면에 고정된 점무늬로 찍는다.
import { DISTANCE, flipAngle, outline } from './flipGeometry';
import type { SnapshotArea } from './flipSnapshot';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export interface FlipTexture { width: number; height: number; tone: Float32Array; alpha: Float32Array }
export interface FlipGrid { dot: number; left: number; top: number }

/** 이미 찍힌 점은 주변과 조금 섞어 명암으로 되돌린다. 투명한 바깥이 검은 테두리로 번지지 않게 한다. */
export function flipTexture(canvas: HTMLCanvasElement, dark: number, light: number): FlipTexture {
  const { width, height } = canvas, pixels = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  const raw = new Float32Array(width * height), alpha = new Float32Array(raw.length), tone = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) { raw[i] = Math.max(0, Math.min(1, (pixels[i * 4] - dark) / (light - dark))); alpha[i] = pixels[i * 4 + 3] / 255; }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    let sum = raw[i] * alpha[i] * .6, weight = alpha[i] * .6;
    for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (u >= 0 && v >= 0 && u < width && v < height) {
      const j = v * width + u, a = alpha[j] * .1; sum += raw[j] * a; weight += a;
    }
    tone[i] = weight ? sum / weight : 0;
  }
  return { width, height, tone, alpha };
}

/** 회전한 화면의 점에서 면 위의 세로 위치와 배율을 거꾸로 구한다. */
export function faceAt(y: number, angle: number, height: number, thick: number): { y: number; scale: number } {
  const a = angle * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), d = height * DISTANCE, z = thick / 2;
  const v = (y * (d + z - z * c) + d * z * s) / (d * c + y * s);
  return { y: v, scale: d / (d + z - v * s - z * c) };
}

/** 원래 판의 가로·세로와 굴대 위치를 유지한 채 화면의 점 눈금에 원근 투영한다. */
export function paintFlip(canvas: HTMLCanvasElement, face: FlipTexture, edge: FlipTexture, area: SnapshotArea, thick: number, grid: FlipGrid, tab: number, dark: readonly number[], light: readonly number[]) {
  const width = area.right - area.left, height = area.bottom - area.top, cx = (area.left + area.right) / 2, cy = (area.top + area.bottom) / 2, angle = flipAngle(tab);
  const corners = outline(angle, width, height, thick), x0 = Math.floor((cx + Math.min(...corners.map(p => p[0])) - grid.left) / grid.dot), y0 = Math.floor((cy + Math.min(...corners.map(p => p[1])) - grid.top) / grid.dot);
  const x1 = Math.ceil((cx + Math.max(...corners.map(p => p[0])) - grid.left) / grid.dot), y1 = Math.ceil((cy + Math.max(...corners.map(p => p[1])) - grid.top) / grid.dot), wide = x1 - x0, high = y1 - y0;
  if (wide < 1 || high < 1) return;
  if (canvas.width !== wide) canvas.width = wide;
  if (canvas.height !== high) canvas.height = high;
  Object.assign(canvas.style, { left: `${grid.left + x0 * grid.dot}px`, top: `${grid.top + y0 * grid.dot}px`, width: `${wide * grid.dot}px`, height: `${high * grid.dot}px` });
  const pen = canvas.getContext('2d')!, image = pen.createImageData(wide, high), out = new Uint32Array(image.data.buffer);
  const rgb = (v: readonly number[]) => (255 << 24 | v[2] << 16 | v[1] << 8 | v[0]) >>> 0, colors = [rgb(dark), rgb(light)];
  function stamp(texture: FlipTexture, x: number, y: number, u: number, v: number, brightness: number) {
    const fx = Math.max(0, Math.min(texture.width - 1, u * texture.width - .5)), fy = Math.max(0, Math.min(texture.height - 1, v * texture.height - .5)), ix = Math.floor(fx), iy = Math.floor(fy), dx = fx - ix, dy = fy - iy;
    const at = iy * texture.width + ix, nextX = Math.min(ix + 1, texture.width - 1), nextY = Math.min(iy + 1, texture.height - 1), b = iy * texture.width + nextX, c = nextY * texture.width + ix, d = nextY * texture.width + nextX;
    const cut = (BAYER[((y + y0) & 3) * 4 + ((x + x0) & 3)] + .5) / 16;
    if (texture.alpha[Math.round(fy) * texture.width + Math.round(fx)] <= cut) return;
    const tone = ((texture.tone[at] * (1 - dx) + texture.tone[b] * dx) * (1 - dy) + (texture.tone[c] * (1 - dx) + texture.tone[d] * dx) * dy) * brightness;
    out[y * wide + x] = colors[tone > cut ? 1 : 0];
  }
  const a = Math.PI * tab, s = Math.sin(a), c = Math.cos(a), half = thick / 2, d = height * DISTANCE, end = s >= 0 ? 1 : -1, rim = end * height / 2;
  const faceLight = .3 + .7 * Math.cos(angle * Math.PI / 180), edgeLight = .45 + .55 * Math.abs(s);
  for (let y = 0; y < high; y++) {
    const py = grid.top + (y + y0 + .5) * grid.dot - cy, row = faceAt(py, angle, height, thick);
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
