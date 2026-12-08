// 빌드에서 비트열로 바꾼 1비트 스프라이트를 정수 배율 픽셀 캔버스로 그린다.
import { h } from './dom';
import { alignPixelCanvas, paintPixelCanvas } from './pixelCanvas';

export interface Sprite { width: number; height: number; bits: string }

/** 칠한 칸은 ink, 나머지는 background로 원본 크기 캔버스에 그린다. */
function rasterize(sprite: Sprite, ink: string, background: string): HTMLCanvasElement {
  const canvas = h('canvas', { width: sprite.width, height: sprite.height });
  const context = canvas.getContext('2d')!;
  context.fillStyle = background;
  context.fillRect(0, 0, sprite.width, sprite.height);
  context.fillStyle = ink;
  const bytes = atob(sprite.bits);
  for (let y = 0; y < sprite.height; y++) {
    for (let x = 0; x < sprite.width; x++) {
      const i = y * sprite.width + x;
      if (bytes.charCodeAt(i >> 3) & (1 << (i & 7))) context.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

/** 원본 한 픽셀을 몇 물리 픽셀로 그릴지 고른다. height는 상자의 내용 높이다. */
export type SpriteFit = (sprite: Sprite, box: { width: number; height: number }, dpr: number) => number;

/** 상자 안에 다 들어가는 가장 큰 배율 */
export const containFit: SpriteFit = (sprite, box, dpr) => Math.min(
  Math.floor(box.width * dpr / sprite.width), Math.floor(box.height * dpr / sprite.height));

/**
 * 정수 물리 배율로 스프라이트를 그린다. 상자보다 크면 위쪽에 맞추고 아래를 자른다.
 * 같은 크기의 스프라이트끼리는 show()로 바꿔 끼워도 배율과 위치가 그대로다.
 */
export function createSpriteView(box: HTMLElement, label: string, fit: SpriteFit = containFit) {
  const canvas = h('canvas', { class: 'sprite-canvas', role: 'img', 'aria-label': label });
  const frame = h('span', { class: 'pixel-frame sprite-frame' }, canvas);
  box.append(frame);
  const theme = getComputedStyle(document.documentElement);
  const ink = theme.getPropertyValue('--ink').trim();
  const background = theme.getPropertyValue('--bg').trim();
  const cache = new Map<Sprite, HTMLCanvasElement>();
  let current: Sprite | null = null;
  let unit = 1;
  let request = 0;
  let disposed = false;

  function render() {
    if (disposed || !current) return;
    let source = cache.get(current);
    if (!source) cache.set(current, source = rasterize(current, ink, background));
    const dpr = window.devicePixelRatio || 1;
    const style = getComputedStyle(box);
    const content = {
      width: box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
      height: box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
    };
    const scale = Math.max(1, fit(current, content, dpr));
    const size = paintPixelCanvas(source, canvas, scale, dpr, background);
    frame.style.width = `${size.width}px`;
    frame.style.height = `${size.height}px`;
    frame.style.alignSelf = size.height > content.height ? 'flex-start' : '';
    unit = size.unit;
    alignPixelCanvas(canvas, frame, unit);
  }
  const schedule = () => { if (!request) request = requestAnimationFrame(() => { request = 0; render(); }); };
  const align = () => { if (!disposed) alignPixelCanvas(canvas, frame, unit); };
  const observer = new ResizeObserver(schedule);
  observer.observe(box);
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', align, true);

  return {
    show(sprite: Sprite) { if (sprite !== current) { current = sprite; render(); } },
    dispose() {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(request);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', align, true);
    },
  };
}
