import type { Sprite } from '../ui/sprite';

const paths = new WeakMap<Sprite, string>();

/** 1비트 스프라이트의 칠한 칸을 SVG path 하나로 (원본 한 칸 = 1단위). 판 SVG 안에서 글자색으로 칠할 때 쓴다. */
export function spritePath(sprite: Sprite): string {
  let d = paths.get(sprite);
  if (d !== undefined) return d;
  const bytes = atob(sprite.bits);
  const parts: string[] = [];
  for (let y = 0; y < sprite.height; y++) {
    // 한 줄에서 이어진 칸은 사각형 하나로 묶는다
    for (let x = 0; x < sprite.width;) {
      const on = (i: number) => bytes.charCodeAt(i >> 3) & (1 << (i & 7));
      if (!on(y * sprite.width + x)) { x++; continue; }
      let end = x + 1;
      while (end < sprite.width && on(y * sprite.width + end)) end++;
      parts.push(`M${x} ${y}h${end - x}v1h${x - end}z`);
      x = end;
    }
  }
  paths.set(sprite, (d = parts.join('')));
  return d;
}

const insides = new WeakMap<Sprite, Map<string, string>>();

/**
 * 윤곽선 안쪽의 빈칸(바깥에서 빈칸으로 이어지지 않는 칸)만 path로. 속이 빈 그림 뒤를 밝은색으로 막을 때 쓴다.
 * keepEmpty: 선으로 둘러싸였지만 비워 둘 틈(꼬리와 몸 사이 등) 안의 칸 하나씩. 그 칸과 이어진 빈칸은 채우지 않는다.
 */
export function spriteInsidePath(sprite: Sprite, keepEmpty: [number, number][] = []): string {
  const memoKey = keepEmpty.join(';');
  const cache = insides.get(sprite) ?? new Map<string, string>();
  insides.set(sprite, cache);
  let d = cache.get(memoKey);
  if (d !== undefined) return d;
  const { width: w, height: h } = sprite;
  const bytes = atob(sprite.bits);
  const on = (i: number) => !!(bytes.charCodeAt(i >> 3) & (1 << (i & 7)));
  const outside = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  for (const [x, y] of keepEmpty) stack.push(y * w + x);
  while (stack.length) {
    const i = stack.pop()!;
    if (outside[i] || on(i)) continue;
    outside[i] = 1;
    const x = i % w, y = (i - x) / w;
    if (x > 0) stack.push(i - 1);
    if (x + 1 < w) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y + 1 < h) stack.push(i + w);
  }
  const parts: string[] = [];
  for (let i = 0; i < w * h; i++) if (!outside[i] && !on(i)) parts.push(`M${i % w} ${Math.floor(i / w)}h1v1h-1z`);
  cache.set(memoKey, (d = parts.join('')));
  return d;
}
