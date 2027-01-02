// 회전하기 전 판의 캔버스와 HTML 글자를 화면과 같은 해상도로 한 장에 담는다(pixel은 물리 픽셀 하나의 CSS 크기). 화면을 베끼는 동안 원본 판은 건드리지 않는다.
const XHTML = 'http://www.w3.org/1999/xhtml';
export interface SnapshotArea { left: number; top: number; right: number; bottom: number }
export interface BoardPlan { html: HTMLCanvasElement }
const resources = new Map<string, Promise<string>>();
const VISUAL = /^(align-|background|border|bottom$|box-|clip|color$|column-|display$|filter$|flex|font|gap$|grid|height$|image-|inset|justify-|left$|letter-|line-|margin|mask|-webkit-mask|max-|min-|object-|opacity$|order$|overflow|padding|position$|right$|row-|text-|top$|transform|vertical-|visibility$|white-|width$|word-|writing-|z-index$)/;

function embedded(url: string): Promise<string> {
  if (url.startsWith('data:')) return Promise.resolve(url);
  const absolute = new URL(url, document.baseURI).href;
  let ready = resources.get(absolute);
  if (!ready) {
    ready = fetch(absolute).then((response) => {
      if (!response.ok) throw new Error(`판 그림을 읽지 못했습니다: ${response.status}`);
      return response.blob();
    }).then((blob) => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob);
    }));
    resources.set(absolute, ready);
  }
  return ready;
}

/** 화면이 쉬는 동안 정적인 HTML 장식만 준비한다. 캔버스와 글은 전환 순간에 가볍게 합친다. */
export async function prepareBoard(node: HTMLElement, area: SnapshotArea, pixel: number): Promise<BoardPlan> {
  const waiting: Promise<void>[] = [], rect = node.getBoundingClientRect();
  const urls = (value: string, save: (next: string) => void) => {
    const found = [...value.matchAll(/url\(["']?([^"')]+)["']?\)/g)];
    if (!found.length) return;
    waiting.push(Promise.all(found.map(async ([whole, url]) => [whole, `url("${await embedded(url)}")`] as const)).then((pairs) => {
      for (const [from, to] of pairs) value = value.split(from).join(to);
      save(value);
    }));
  };
  function mirror(source: Node): Node | null {
    if (!(source instanceof Element)) {
      if (source.nodeType !== Node.TEXT_NODE || !source.textContent?.trim()) return source.cloneNode(false);
      const blank = document.createElementNS(XHTML, 'span');
      blank.style.cssText = 'color:transparent;text-shadow:none'; blank.textContent = source.textContent;
      return blank;
    }
    if (source.matches('.status, script, style')) return null;
    const style = getComputedStyle(source);
    if (style.display === 'none') return null;
    const dynamic = source instanceof HTMLCanvasElement || source instanceof SVGSVGElement;
    const target = dynamic ? document.createElementNS(XHTML, 'div')
      : source instanceof HTMLInputElement ? document.createElementNS(XHTML, 'div') : source.cloneNode(false) as Element;
    target.removeAttribute('id');
    const css = (target as HTMLElement | SVGElement).style;
    for (const property of style) {
      if (!VISUAL.test(property)) continue;
      const value = style.getPropertyValue(property);
      css.setProperty(property, value);
      if (value.includes('url(')) urls(value, (next) => css.setProperty(property, next));
    }
    css.setProperty('animation', 'none'); css.setProperty('transition', 'none');
    if (dynamic) css.setProperty('opacity', '0');
    else if (source instanceof HTMLInputElement) target.textContent = '';
    else {
      for (const child of source.childNodes) { const copy = mirror(child); if (copy) target.append(copy); }
      if (source instanceof HTMLImageElement) waiting.push(embedded(source.currentSrc || source.src).then((src) => { target.setAttribute('src', src); }));
      for (const pseudo of ['::before', '::after']) {
        const ink = getComputedStyle(source, pseudo);
        if (ink.content === 'none' || ink.content === 'normal' || ink.display === 'none') continue;
        const part = document.createElementNS(XHTML, 'span');
        for (const property of ink) if (VISUAL.test(property)) part.style.setProperty(property, ink.getPropertyValue(property));
        part.textContent = ink.content.replace(/^["']|["']$/g, '');
        if (pseudo === '::before') target.prepend(part); else target.append(part);
      }
    }
    return target;
  }
  const copy = mirror(node) as HTMLElement;
  // 원래 inset과 논리 좌표가 캡처용 left·top을 덮어쓰지 않게 지운다.
  for (const property of [...copy.style]) if (/^(inset|margin|left$|top$|right$|bottom$)/.test(property)) copy.style.removeProperty(property);
  Object.assign(copy.style, { position: 'absolute', left: `${rect.left - area.left}px`, top: `${rect.top - area.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, margin: '0', transform: 'none', filter: 'none', opacity: '1', visibility: 'visible' });
  const width = area.right - area.left, height = area.bottom - area.top, wrapper = document.createElementNS(XHTML, 'div');
  wrapper.style.cssText = `position:relative;width:${width}px;height:${height}px;overflow:hidden`;
  const fonts = document.createElementNS(XHTML, 'style'), fontRules: string[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try { rules = sheet.cssRules; } catch { continue; }
    for (const rule of rules) if (rule instanceof CSSFontFaceRule) {
      const text = rule.cssText, index = fontRules.push(text) - 1;
      urls(text, (next) => { fontRules[index] = next; });
    }
  }
  await Promise.all(waiting);
  fonts.textContent = fontRules.join('\n');
  wrapper.append(fonts, copy);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(wrapper)}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width / pixel)); canvas.height = Math.max(1, Math.round(height / pixel));
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { html: canvas };
}

/** 줄이 바뀐 글은 화면에서 끊긴 자리마다 나눈다 */
function linesOf(node: Text, whole: string, rect: DOMRect): { text: string; rect: DOMRect }[] {
  const range = document.createRange(), raw = node.data, lines: { from: number; to: number; rect: DOMRect }[] = [];
  range.selectNodeContents(node);
  if (range.getClientRects().length < 2) return [{ text: whole, rect }];
  for (let i = 0; i < raw.length; i++) {
    range.setStart(node, i); range.setEnd(node, i + 1);
    const r = range.getBoundingClientRect(), last = lines[lines.length - 1];
    if (!r.width) continue;
    if (last && Math.abs(last.rect.top - r.top) < r.height / 2) last.to = i + 1; else lines.push({ from: i, to: i + 1, rect: r });
  }
  return lines.map(({ from, to, rect: at }) => ({ text: raw.slice(from, to).replace(/\s+/g, ' ').trimEnd(), rect: at }));
}

/** 준비된 장식 위에 현재 캔버스·SVG·글자만 합친다. PNG 인코딩이나 전체 CSS 복사는 하지 않는다. */
export async function captureBoard(node: HTMLElement, area: SnapshotArea, pixel: number, plan: BoardPlan): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round((area.right - area.left) / pixel)); canvas.height = Math.max(1, Math.round((area.bottom - area.top) / pixel));
  const pen = canvas.getContext('2d')!;
  pen.imageSmoothingEnabled = false;
  const styles = new Map<Element, CSSStyleDeclaration>(), styleOf = (el: Element) => { let style = styles.get(el); if (!style) { style = getComputedStyle(el); styles.set(el, style); } return style; };
  const alpha = new Map<Element, number>();
  // display: none은 자식의 스타일에 나타나지 않고, 그 안의 SVG 글자는 원점에 놓인 크기가 재어진다. 위로 거슬러 가며 거른다
  const opacity = (el: Element): number => { if (el === node) return 1; let n = alpha.get(el); if (n === undefined) { const style = styleOf(el); n = style.display === 'none' ? 0 : Number(style.opacity) * (el.parentElement ? opacity(el.parentElement) : 1); alpha.set(el, n); } return n; };
  const canvases = [...node.querySelectorAll('canvas')].filter(c => !c.closest('.status') && c.width && c.height).map(c => ({ source: c, rect: c.getBoundingClientRect(), style: styleOf(c), alpha: opacity(c) }));
  const draw = ({ source, rect, style, alpha }: typeof canvases[number]) => {
    if (!rect.width || !rect.height || style.visibility === 'hidden' || style.display === 'none') return;
    pen.globalAlpha = alpha;
    pen.drawImage(source, (rect.left - area.left) / pixel, (rect.top - area.top) / pixel, rect.width / pixel, rect.height / pixel);
  };
  for (const layer of canvases) if (layer.source.classList.contains('board-plate')) draw(layer);
  pen.globalAlpha = 1; pen.drawImage(plan.html, 0, 0, canvas.width, canvas.height);
  for (const layer of canvases) if (!layer.source.classList.contains('board-plate')) draw(layer);
  pen.globalAlpha = 1;
  const vectorStyles = ['x', 'y', 'width', 'height', 'color', 'fill', 'fill-opacity', 'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'visibility', 'display', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant', 'font-kerning', 'text-anchor', 'dominant-baseline', 'text-decoration', 'letter-spacing', 'transform', 'transform-origin', 'vector-effect', 'shape-rendering', 'image-rendering', 'paint-order'];
  const vectors = [...node.querySelectorAll('svg')].filter(svg => !svg.parentElement?.closest('svg') && !svg.closest('.status')).map(async svg => {
    const rect = svg.getBoundingClientRect(), style = styleOf(svg);
    if (!rect.width || !rect.height || style.visibility === 'hidden' || style.display === 'none') return null;
    const clone = svg.cloneNode(true) as SVGSVGElement, from = [svg, ...svg.querySelectorAll('*')], to = [clone, ...clone.querySelectorAll('*')];
    from.forEach((el, i) => {
      const css = styleOf(el), own = (to[i] as SVGElement).style;
      for (const property of vectorStyles) own.setProperty(property, css.getPropertyValue(property));
      // 크기를 따르지 않는 선은 그림으로 옮기면 화면 배율도 따르지 않는다
      if (css.getPropertyValue('vector-effect') === 'non-scaling-stroke') for (const property of ['stroke-width', 'stroke-dasharray', 'stroke-dashoffset'])
        own.setProperty(property, css.getPropertyValue(property).replace(/[\d.]+/g, (n) => String(Number(n) / pixel)));
    });
    Object.assign(clone.style, { width: `${rect.width}px`, height: `${rect.height}px`, transform: 'none', opacity: '1' });
    clone.setAttribute('width', String(rect.width)); clone.setAttribute('height', String(rect.height));
    for (const text of clone.querySelectorAll('text')) text.remove(); // 글은 아래에서 캔버스에 바로 적는다. 그림마다 글꼴을 통째로 넣으면 넘기는 순간이 버벅인다
    const image = new Image(); image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
    const a = opacity(svg); await image.decode();
    return { image, rect, alpha: a };
  });
  const texts: { text: string; x: number; top: number; font: string; color: string; alpha: number; align?: CanvasTextAlign; middle?: number; halo?: string; box?: { rect: DOMRect; color: string } }[] = [], walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const parent = text.parentElement, value = text.textContent?.replace(/\s+/g, ' ');
    if (!parent || !value?.trim() || parent.closest('.status, script, style')) continue;
    const style = styleOf(parent); if (style.visibility === 'hidden' || !opacity(parent)) continue;
    const vector = parent instanceof SVGGraphicsElement, scale = vector ? parent.getScreenCTM()?.a ?? 1 : 1;
    range.selectNodeContents(text); const r = range.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    // 사진 위에 놓인 글의 상자(콘의 번호)는 장식에 담기면 사진에 덮이므로 글과 함께 칠한다
    const back = parent.getBoundingClientRect(), box = !vector && !/^(transparent|rgba\(.*, 0\))$/.test(style.backgroundColor) && canvases.some(({ source, rect: c }) => !source.classList.contains('board-plate')
      && source.compareDocumentPosition(parent) & Node.DOCUMENT_POSITION_FOLLOWING && c.left < back.right && c.right > back.left && c.top < back.bottom && c.bottom > back.top) ? { rect: back, color: style.backgroundColor } : undefined;
    for (const line of vector ? [{ text: value, rect: r }] : linesOf(text as Text, value, r)) texts.push({ text: line.text, x: (line.rect.left - area.left) / pixel, top: (line.rect.top - area.top) / pixel, font: `${style.fontStyle} ${style.fontWeight} ${parseFloat(style.fontSize) * scale / pixel}px ${style.fontFamily}`, color: vector ? style.fill : style.color, alpha: opacity(parent), halo: vector ? undefined : style.textShadow, box });
  }
  for (const input of node.querySelectorAll('input')) {
    if (!input.value || input.closest('.status')) continue;
    const r = input.getBoundingClientRect(), style = styleOf(input), size = parseFloat(style.fontSize);
    if (!r.width || !r.height || style.visibility === 'hidden') continue;
    const align = style.textAlign === 'center' ? 'center' : style.textAlign === 'right' || style.textAlign === 'end' ? 'right' : 'left';
    const x = align === 'center' ? (r.left + r.right) / 2 : align === 'right' ? r.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth) : r.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
    texts.push({ text: input.value, x: (x - area.left) / pixel, top: 0, middle: ((r.top + r.bottom) / 2 - area.top) / pixel, font: `${style.fontStyle} ${style.fontWeight} ${size / pixel}px ${style.fontFamily}`, color: style.color, alpha: opacity(input), align });
  }
  for (const layer of await Promise.all(vectors)) if (layer) {
    pen.globalAlpha = layer.alpha; const r = layer.rect;
    pen.drawImage(layer.image, (r.left - area.left) / pixel, (r.top - area.top) / pixel, r.width / pixel, r.height / pixel);
  }
  for (const text of texts) {
    pen.font = text.font; pen.fillStyle = text.color; pen.globalAlpha = text.alpha;
    pen.textAlign = text.align ?? 'left';
    if (text.box) {
      const { rect: r, color } = text.box, x = Math.round((r.left - area.left) / pixel), y = Math.round((r.top - area.top) / pixel);
      pen.fillStyle = color; pen.fillRect(x, y, Math.round((r.right - area.left) / pixel) - x, Math.round((r.bottom - area.top) / pixel) - y);
    }
    const metrics = pen.measureText(text.text);
    const y = text.middle === undefined ? text.top + metrics.fontBoundingBoxAscent : Math.round(text.middle + (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2);
    // 글자 둘레를 비우는 번짐 없는 그림자("색 x y 0px"의 나열)
    for (const [, color, x, down] of (text.halo ?? '').matchAll(/(rgba?\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px 0px/g)) { pen.fillStyle = color; pen.fillText(text.text, text.x + Number(x) / pixel, y + Number(down) / pixel); }
    pen.fillStyle = text.color; pen.fillText(text.text, text.x, y);
  }
  pen.globalAlpha = 1;
  return canvas;
}
