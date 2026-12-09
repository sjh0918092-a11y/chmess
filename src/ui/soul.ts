// 영혼 표시: 사용자가 그린 19×19 혼 아이콘과 숫자. 음수도 같은 아이콘을 쓴다.
import soulSprite from '../assets/soul.svg?sprite';
import { h } from './dom';
import { inkColor, paintSprite } from './sprite';

/** 음수는 하이픈 대신 마이너스 기호로 적는다. */
export const soulNumber = (n: number) => (n < 0 ? `−${-n}` : String(n));

/** 아이콘 한 칸이 화면 px로 size/19가 되도록, 물리 픽셀 정수 배율로 그린다. */
function soulIcon(cssSize: number, ink: string): HTMLCanvasElement {
  const canvas = h('canvas', { class: 'soul-icon', 'aria-hidden': 'true' });
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.round((cssSize / soulSprite.width) * dpr));
  paintSprite(canvas, soulSprite, ink, scale);
  canvas.style.width = `${(soulSprite.width * scale) / dpr}px`;
  canvas.style.height = `${(soulSprite.height * scale) / dpr}px`;
  return canvas;
}

/** 아이콘 + 값. ink는 어두운 바탕(선택된 탭 등)에서 밝은 색을 줄 때 쓴다. from을 주면 "3 → 6"처럼 바뀌기 전 값부터 적는다. */
export function soulBadge(value: number, opts: { label: string; from?: number; size?: number; ink?: string }): HTMLElement {
  const { label, from, size = 38, ink = inkColor() } = opts;
  const changed = from !== undefined && from !== value;
  return h('span', { class: 'soul', role: 'img', 'aria-label': label },
    soulIcon(size, ink),
    changed ? h('span', { class: 'soul-from', 'aria-hidden': 'true' }, `${soulNumber(from)} →`) : null,
    h('span', { class: changed ? 'soul-value changed' : 'soul-value', 'aria-hidden': 'true' }, soulNumber(value)));
}
