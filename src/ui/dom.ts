// 작은 DOM 도우미. 문자열은 항상 textContent로 넣는다.
type Child = Node | string | null | undefined | false;
type Attrs = Record<string, string | number | boolean | EventListener | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export function stars(n: number, total = 3): HTMLElement {
  const wrap = h('span', { class: 'stars', 'aria-label': `별 ${n}개` });
  for (let i = 0; i < total; i++) wrap.append(h('span', { class: i < n ? 'star on' : 'star' }, '★'));
  return wrap;
}

export function stone(side: 0 | 1, extra = ''): HTMLElement {
  return h('span', { class: `stone ${side === 0 ? 'black' : 'white'} ${extra}`, 'aria-hidden': 'true' });
}

/** null을 걸러 내고 자식을 교체한다. */
export function fill(el: Element, ...children: Child[]) {
  el.replaceChildren(...(children.filter((c) => c !== null && c !== undefined && c !== false) as (Node | string)[]));
}

/** 흰 깃발 아이콘 (포기 버튼용) */
export function flagIcon(): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  const pole = document.createElementNS(NS, 'path');
  pole.setAttribute('d', 'M3.5 1.5v13');
  pole.setAttribute('stroke', 'currentColor');
  pole.setAttribute('stroke-width', '1.6');
  pole.setAttribute('stroke-linecap', 'round');
  const cloth = document.createElementNS(NS, 'path');
  cloth.setAttribute('d', 'M4.3 2.3h8.2l-2 3 2 3H4.3z');
  cloth.setAttribute('fill', 'currentColor');
  svg.append(pole, cloth);
  return svg;
}

export function backspaceIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 16');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M8 1H23V15H8L1 8ZM12 5L18 11M18 5L12 11');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  svg.append(path);
  return svg;
}
