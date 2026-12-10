// 영혼 표시: 사용자가 그린 19×19 혼 아이콘과 숫자. 음수도 같은 아이콘을 쓴다.
import soulSprite from '../assets/soul.svg?sprite';
import { h } from './dom';
import { maskIcon } from './sprite';

/** 음수는 하이픈 대신 마이너스 기호로 적는다. */
export const soulNumber = (n: number) => (n < 0 ? `−${-n}` : String(n));

/** 아이콘은 늘 글자색을 따른다: 흐린 탭, 선택된 탭, 결과 카드 모두 같다. */
const soulIcon = (cssSize: number) => maskIcon(soulSprite, cssSize, 'soul-icon');

/** 아이콘 + 값. from을 주면 "3 → 6"처럼 바뀌기 전 값부터 적는다. */
export function soulBadge(value: number, opts: { label: string; from?: number; size?: number }): HTMLElement {
  const { label, from, size = 38 } = opts;
  const changed = from !== undefined && from !== value;
  return h('span', { class: 'soul', role: 'img', 'aria-label': label },
    soulIcon(size),
    changed ? h('span', { class: 'soul-from', 'aria-hidden': 'true' }, `${soulNumber(from)} →`) : null,
    h('span', { class: changed ? 'soul-value changed' : 'soul-value', 'aria-hidden': 'true' }, soulNumber(value)));
}
