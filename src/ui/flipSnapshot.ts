// 회전하기 전 판의 캔버스와 HTML 글자를 한 장에 담는다. 화면을 베끼는 동안 원본 판은 건드리지 않는다.
const XHTML = 'http://www.w3.org/1999/xhtml';
export interface SnapshotArea { left: number; top: number; right: number; bottom: number }
const resources = new Map<string, Promise<string>>();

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

export async function snapshotBoard(node: HTMLElement, area: SnapshotArea, dot: number): Promise<HTMLCanvasElement> {
  const waiting: Promise<void>[] = [], families = new Set<string>(), rect = node.getBoundingClientRect();
  const urls = (value: string, save: (next: string) => void) => {
    const found = [...value.matchAll(/url\(["']?([^"')]+)["']?\)/g)];
    if (!found.length) return;
    waiting.push(Promise.all(found.map(async ([whole, url]) => [whole, `url("${await embedded(url)}")`] as const)).then((pairs) => {
      for (const [from, to] of pairs) value = value.split(from).join(to);
      save(value);
    }));
  };
  function mirror(source: Node): Node | null {
    if (!(source instanceof Element)) return source.cloneNode(false);
    if (source.matches('.status, script, style')) return null;
    const style = getComputedStyle(source);
    if (style.display === 'none') return null;
    const target = source instanceof HTMLCanvasElement ? document.createElementNS(XHTML, 'img')
      : source instanceof HTMLInputElement ? document.createElementNS(XHTML, 'div') : source.cloneNode(false) as Element;
    target.removeAttribute('id');
    const css = (target as HTMLElement | SVGElement).style;
    for (const property of style) {
      if (property.startsWith('--')) continue;
      const value = style.getPropertyValue(property);
      css.setProperty(property, value);
      if (value.includes('url(')) urls(value, (next) => css.setProperty(property, next));
    }
    css.setProperty('animation', 'none'); css.setProperty('transition', 'none');
    families.add(style.fontFamily);
    if (source instanceof HTMLCanvasElement) {
      if (source.width && source.height) target.setAttribute('src', source.toDataURL());
    } else if (source instanceof HTMLInputElement) target.textContent = source.value;
    else {
      for (const child of source.childNodes) { const copy = mirror(child); if (copy) target.append(copy); }
      if (source instanceof HTMLImageElement) waiting.push(embedded(source.currentSrc || source.src).then((src) => { target.setAttribute('src', src); }));
      for (const pseudo of ['::before', '::after']) {
        const ink = getComputedStyle(source, pseudo);
        if (ink.content === 'none' || ink.content === 'normal' || ink.display === 'none') continue;
        const part = document.createElementNS(XHTML, 'span');
        for (const property of ink) if (!property.startsWith('--')) part.style.setProperty(property, ink.getPropertyValue(property));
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
    for (const rule of rules) if (rule instanceof CSSFontFaceRule && [...families].some((family) => family.includes(rule.style.fontFamily.replace(/["']/g, '')))) {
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
  canvas.width = Math.max(1, Math.round(width / dot)); canvas.height = Math.max(1, Math.round(height / dot));
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
