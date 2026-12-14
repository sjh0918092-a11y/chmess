// 빌드에서 비트열로 바꾼 1비트 스프라이트를 원본 크기 캔버스로 그린다.
// 확대는 가상 화면(virtualScreen)의 정수 배율에 맡긴다.
import backspaceSprite from '../assets/backspace.svg?sprite';
import flagSprite from '../assets/flag.svg?sprite';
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

const masks = new WeakMap<Sprite, Map<number, string>>();

/** 정수 배율로 그린 스프라이트를 마스크 이미지 URL로 (스프라이트·배율마다 한 번). */
function maskUrl(sprite: Sprite, scale: number): string {
  let byScale = masks.get(sprite);
  if (!byScale) masks.set(sprite, (byScale = new Map()));
  let url = byScale.get(scale);
  if (!url) {
    const canvas = document.createElement('canvas');
    paintSprite(canvas, sprite, '#000', scale);
    url = `url(${canvas.toDataURL()})`;
    byScale.set(scale, url);
  }
  return url;
}

/**
 * 스프라이트 한 칸이 물리 픽셀 정수 배가 되도록 그린 마스크 아이콘.
 * 마스크로 칠하므로 늘 글자색(currentColor)을 따른다. cssSize는 원하는 폭(CSS px)의 기준.
 */
export function maskIcon(sprite: Sprite, cssSize: number, className: string): HTMLElement {
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.round((cssSize / sprite.width) * dpr));
  const icon = h('span', { class: `mask-icon ${className}`, 'aria-hidden': 'true' });
  const url = maskUrl(sprite, scale);
  icon.style.width = `${(sprite.width * scale) / dpr}px`;
  icon.style.height = `${(sprite.height * scale) / dpr}px`;
  icon.style.maskImage = url;
  icon.style.setProperty('-webkit-mask-image', url);
  return icon;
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

/** 흰 깃발 아이콘 (포기 버튼용). 12×13 픽셀 아트를 2배로 */
export const flagIcon = () => maskIcon(flagSprite, 24, 'flag-icon');

/** 지우기 화살표 (돌 줍기 입력·계산기). 12×7 픽셀 아트를 2배로 */
export const backspaceIcon = () => maskIcon(backspaceSprite, 24, 'backspace-icon');
