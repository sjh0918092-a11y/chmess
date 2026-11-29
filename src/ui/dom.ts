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
