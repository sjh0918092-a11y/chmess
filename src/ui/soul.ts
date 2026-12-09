// 영혼 표시: 사용자가 그린 19×19 혼 아이콘과 숫자. 음수도 같은 아이콘을 쓴다.
import soulSprite from '../assets/soul.svg?sprite';
import { h } from './dom';
import { paintSprite } from './sprite';

/** 음수는 하이픈 대신 마이너스 기호로 적는다. */
export const soulNumber = (n: number) => (n < 0 ? `−${-n}` : String(n));

const masks = new Map<number, string>();

/** 정수 배율로 그린 아이콘을 마스크 이미지로 만든다 (배율마다 한 번). */
function maskUrl(scale: number): string {
  let url = masks.get(scale);
  if (!url) {
    const canvas = document.createElement('canvas');
    paintSprite(canvas, soulSprite, '#000', scale);
    url = `url(${canvas.toDataURL()})`;
    masks.set(scale, url);
  }
  return url;
}

/**
 * 아이콘 한 칸이 물리 픽셀 정수 배가 되도록 그린다. 마스크로 칠하므로
 * 아이콘은 늘 글자색(currentColor)을 따른다: 흐린 탭, 선택된 탭, 결과 카드 모두 같다.
 */
function soulIcon(cssSize: number): HTMLElement {
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.round((cssSize / soulSprite.width) * dpr));
  const icon = h('span', { class: 'soul-icon', 'aria-hidden': 'true' });
  const url = maskUrl(scale);
  icon.style.width = `${(soulSprite.width * scale) / dpr}px`;
  icon.style.height = `${(soulSprite.height * scale) / dpr}px`;
  icon.style.maskImage = url;
  icon.style.setProperty('-webkit-mask-image', url);
  return icon;
}

/** 아이콘 + 값. from을 주면 "3 → 6"처럼 바뀌기 전 값부터 적는다. */
export function soulBadge(value: number, opts: { label: string; from?: number; size?: number }): HTMLElement {
  const { label, from, size = 38 } = opts;
  const changed = from !== undefined && from !== value;
  return h('span', { class: 'soul', role: 'img', 'aria-label': label },
    soulIcon(size),
    changed ? h('span', { class: 'soul-from', 'aria-hidden': 'true' }, `${soulNumber(from)} →`) : null,
    h('span', { class: changed ? 'soul-value changed' : 'soul-value', 'aria-hidden': 'true' }, soulNumber(value)));
}
