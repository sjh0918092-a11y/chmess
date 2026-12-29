const NS = 'http://www.w3.org/2000/svg';

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/**
 * 판 그림이 화면에서 커지거나 줄어도 그 안의 글자는 정한 픽셀 크기로 나오게, 화면 1픽셀이 그림에서 얼마인지를 --zoom에 둔다. 명조는 정한 크기에서만 선명하다.
 * room은 글이 놓이는 여백의 폭(그림의 단위). 화면에서 40px 글이 들어가지 않게 좁으면 20px로 적는다
 */
export function fitText(root: SVGSVGElement, room = Infinity): void {
  new ResizeObserver(() => {
    const scale = root.getScreenCTM()?.a;
    if (!scale) return;
    root.style.setProperty('--zoom', String(1 / scale));
    if (room * scale < 34) root.style.setProperty('--serif-size', '20px'); else root.style.removeProperty('--serif-size');
  }).observe(root);
}
