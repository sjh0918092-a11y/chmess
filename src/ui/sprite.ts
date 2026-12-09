// 빌드에서 비트열로 바꾼 1비트 스프라이트를 원본 크기 캔버스로 그린다.
// 확대는 가상 화면(virtualScreen)의 정수 배율에 맡긴다.
import { h } from './dom';

export interface Sprite { width: number; height: number; bits: string }

/** 칠한 칸은 ink, 나머지는 투명한 캔버스에 그린다. scale은 원본 한 칸의 캔버스 픽셀 수 */
export function paintSprite(canvas: HTMLCanvasElement, sprite: Sprite, ink: string, scale = 1) {
  canvas.width = sprite.width * scale;
  canvas.height = sprite.height * scale;
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = ink;
  const bytes = atob(sprite.bits);
  for (let y = 0; y < sprite.height; y++) {
    for (let x = 0; x < sprite.width; x++) {
      const i = y * sprite.width + x;
      if (bytes.charCodeAt(i >> 3) & (1 << (i & 7))) context.fillRect(x * scale, y * scale, scale, scale);
    }
  }
}

export const inkColor = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();

export function createSprite(className: string, label: string) {
  const canvas = h('canvas', { class: `sprite ${className}`, role: 'img', 'aria-label': label });
  const ink = inkColor();
  let current: Sprite | null = null;
  return {
    el: canvas,
    show(sprite: Sprite) {
      if (sprite === current) return;
      current = sprite;
      paintSprite(canvas, sprite, ink);
    },
  };
}
