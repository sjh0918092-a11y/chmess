import { SKULL_SIZE, type SkullPose } from './skullPartsLayout';
import type { loadSkull } from './skullParts';

// 발치의 해골만 철판 위 도색으로 찍는다. 원본 조각과 다른 화면의 해골은 그대로 둔다.
const PAINT = [168, 178, 147], WIDTH = SKULL_SIZE, HEIGHT = SKULL_SIZE + 64;
const grain = (x: number, y: number, seed = 0) => {
  let n = Math.imul(x + 173, 374761393) ^ Math.imul(y + 257, 668265263) ^ seed;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967296;
};
const smooth = (t: number) => t * t * (3 - 2 * t);
/** 낮은 주파수의 얼룩. 가장자리 전체를 두르는 후광 대신 군데군데 분사 흔적을 남긴다. */
function patch(x: number, y: number) {
  const u = x / 13, v = y / 13, ix = Math.floor(u), iy = Math.floor(v), fx = smooth(u - ix), fy = smooth(v - iy);
  const a = grain(ix, iy, 91) * (1 - fx) + grain(ix + 1, iy, 91) * fx;
  const b = grain(ix, iy + 1, 91) * (1 - fx) + grain(ix + 1, iy + 1, 91) * fx;
  return Math.max(0, (a * (1 - fy) + b * fy - .48) / .52);
}

export function createSkullStencil(skull: Awaited<ReturnType<typeof loadSkull>>) {
  const raw = document.createElement('canvas'); raw.width = WIDTH; raw.height = HEIGHT;
  const pen = raw.getContext('2d', { willReadFrequently: true })!;
  const cache = new Map<string, HTMLCanvasElement>();
  const size = WIDTH * HEIGHT, clouds = new Float32Array(size), grains = new Float32Array(size);
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const i = y * WIDTH + x; clouds[i] = patch(x, y); grains[i] = grain(x, y, 314);
  }

  function stamp(pose?: SkullPose) {
    const key = JSON.stringify(pose ?? {}), saved = cache.get(key);
    if (saved) { cache.delete(key); cache.set(key, saved); return saved; }
    pen.clearRect(0, 0, WIDTH, HEIGHT);
    // 검은 잇몸 덮개가 뿌리를 가린 다음 검은 점을 비워야 치아 조립이 유지된다.
    skull.draw(pen, 0, 0, 1, pose);
    const source = pen.getImageData(0, 0, WIDTH, HEIGHT).data;
    const white = new Uint8Array(size), sum = new Uint32Array((WIDTH + 1) * (HEIGHT + 1));
    for (let y = 0; y < HEIGHT; y++) for (let x = 0, row = 0; x < WIDTH; x++) {
      const i = y * WIDTH + x;
      white[i] = +(source[i * 4 + 3] > 127 && source[i * 4] > 127);
      row += white[i]; sum[(y + 1) * (WIDTH + 1) + x + 1] = sum[y * (WIDTH + 1) + x + 1] + row;
    }
    // 원본 디더링의 낱점을 윤곽으로 착각하지 않도록 넓은 도색 면만 찾는다.
    const distance = new Uint8Array(size);
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      const l = Math.max(0, x - 2), r = Math.min(WIDTH, x + 3), t = Math.max(0, y - 2), b = Math.min(HEIGHT, y + 3), stride = WIDTH + 1;
      const covered = sum[b * stride + r] - sum[b * stride + l] - sum[t * stride + r] + sum[t * stride + l];
      distance[y * WIDTH + x] = covered / ((r - l) * (b - t)) > .5 ? 0 : 4;
    }
    const solid = distance.slice();
    for (let y = 1; y < HEIGHT; y++) for (let x = 1; x < WIDTH - 1; x++) {
      const i = y * WIDTH + x;
      distance[i] = Math.min(distance[i], distance[i - 1] + 1, distance[i - WIDTH] + 1, distance[i - WIDTH - 1] + 1, distance[i - WIDTH + 1] + 1);
    }
    for (let y = HEIGHT - 2; y >= 0; y--) for (let x = WIDTH - 2; x > 0; x--) {
      const i = y * WIDTH + x;
      distance[i] = Math.min(distance[i], distance[i + 1] + 1, distance[i + WIDTH] + 1, distance[i + WIDTH - 1] + 1, distance[i + WIDTH + 1] + 1);
    }
    const canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT;
    const context = canvas.getContext('2d')!, image = context.createImageData(WIDTH, HEIGHT), pixels = new Uint32Array(image.data.buffer);
    const ink = (255 << 24 | PAINT[2] << 16 | PAINT[1] << 8 | PAINT[0]) >>> 0;
    for (let y = 1; y < HEIGHT - 1; y++) for (let x = 1; x < WIDTH - 1; x++) {
      const i = y * WIDTH + x, fleck = clouds[i], noise = grains[i];
      const edge = solid[i] === 0 && (solid[i - 1] || solid[i + 1] || solid[i - WIDTH] || solid[i + WIDTH]);
      const keep = white[i] ? noise > .0015 + fleck * (edge ? .22 : .012)
        : distance[i] > 0 && distance[i] < 4 && noise < fleck * [0, .48, .19, .055][distance[i]];
      if (keep) pixels[i] = ink;
    }
    context.putImageData(image, 0, 0);
    if (cache.size >= 32) cache.delete(cache.keys().next().value!);
    cache.set(key, canvas);
    return canvas;
  }

  return {
    draw(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, pose?: SkullPose) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(stamp(pose), x, y, WIDTH * scale, HEIGHT * scale);
    },
  };
}
