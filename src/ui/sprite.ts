// 빌드에서 비트열로 바꾼 1비트 스프라이트를 원본 크기 캔버스로 그린다.
// 확대는 가상 화면(virtualScreen)의 정수 배율에 맡긴다.
import { h } from './dom';

export interface Sprite { width: number; height: number; bits: string }

/** 칠한 칸은 ink, 나머지는 투명한 원본 크기 캔버스에 그린다. */
function paint(canvas: HTMLCanvasElement, sprite: Sprite, ink: string) {
  canvas.width = sprite.width;
  canvas.height = sprite.height;
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, sprite.width, sprite.height);
  context.fillStyle = ink;
  const bytes = atob(sprite.bits);
  for (let y = 0; y < sprite.height; y++) {
    for (let x = 0; x < sprite.width; x++) {
      const i = y * sprite.width + x;
      if (bytes.charCodeAt(i >> 3) & (1 << (i & 7))) context.fillRect(x, y, 1, 1);
    }
  }
}

export function createSprite(className: string, label: string) {
  const canvas = h('canvas', { class: `sprite ${className}`, role: 'img', 'aria-label': label });
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
  let current: Sprite | null = null;
  return {
    el: canvas,
    show(sprite: Sprite) {
      if (sprite === current) return;
      current = sprite;
      paint(canvas, sprite, ink);
    },
  };
}
