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
