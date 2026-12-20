// 영혼·진리 표시: 사용자가 그린 19×19 아이콘(혼, 눈)과 숫자.
import soulSprite from '../assets/soul.svg?sprite';
import truthSprite from '../assets/truth.svg?sprite';
import { h } from './dom';
import { maskIcon, type Sprite } from './sprite';

/** 음수는 하이픈 대신 마이너스 기호로 적는다. */
export const soulNumber = (n: number) => (n < 0 ? `−${-n}` : String(n));

interface BadgeOptions { label: string; from?: number; size?: number }

/** 아이콘 + 값. from을 주면 "3 → 6"처럼 바뀌기 전 값부터 적는다. 아이콘은 늘 글자색을 따른다. */
function badge(sprite: Sprite, className: string, value: number, { label, from, size = 38 }: BadgeOptions): HTMLElement {
  const changed = from !== undefined && from !== value;
  return h('span', { class: className, role: 'img', 'aria-label': label },
    maskIcon(sprite, size, 'soul-icon'),
    changed ? h('span', { class: 'soul-from', 'aria-hidden': 'true' }, `${soulNumber(from)} →`) : null,
    h('span', { class: changed ? 'soul-value changed' : 'soul-value', 'aria-hidden': 'true' }, soulNumber(value)));
}

export const soulBadge = (value: number, opts: BadgeOptions) => badge(soulSprite, 'soul', value, opts);
export const truthBadge = (value: number, opts: BadgeOptions) => badge(truthSprite, 'soul truth', value, opts);
