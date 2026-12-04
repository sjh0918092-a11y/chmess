import blackUrl from '../assets/stone-black.svg';
import whiteUrl from '../assets/stone-white.svg';
import { pixelScale } from '../core/pixelScale';
import { h } from './dom';
import { alignPixelCanvas, paintPixelCanvas } from './pixelCanvas';

interface StonePileOptions {
  slots: number;
  columns?: number;
  gap?: number;
  side?: 0 | 1;
  className?: string;
  inline?: boolean;
  maxStoneSize?: number;
}

/** 무더기 전체를 한 번 그린다. 같은 무더기의 모든 돌은 언제나 같은 픽셀 배율이다. */
export function createStonePile(options: StonePileOptions) {
  const { slots, gap = 3 } = options;
  const canvas = h('canvas', { class: 'stone-canvas', 'aria-hidden': 'true' });
  const frame = h('span', { class: 'pixel-frame' }, canvas);
  const el = h(options.inline ? 'span' : 'div', {
    class: `pixel-stones ${options.className ?? ''}`, 'aria-hidden': 'true',
    style: options.columns ? `--per-row:${options.columns}` : undefined,
  }, frame);
  const source = h('canvas');
  const image = new Image();
  const background = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  let count = slots;
  let disposed = false;
  let unit = 1;
  let frameRequest = 0;

  function render() {
    if (disposed) return;
    const columns = Math.max(1, Math.min(slots, parseInt(getComputedStyle(el).getPropertyValue('--per-row')) || 1));
    const rows = Math.max(1, Math.ceil(slots / columns));
    const width = columns * (17 + gap) - gap, height = rows * (17 + gap) - gap;
    if (source.width !== width) source.width = width;
    if (source.height !== height) source.height = height;
    const context = source.getContext('2d')!;
    context.imageSmoothingEnabled = false;
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    if (image.naturalWidth) for (let i = 0; i < count; i++)
      context.drawImage(image, i % columns * (17 + gap), Math.floor(i / columns) * (17 + gap), 17, 17);
    const dpr = window.devicePixelRatio || 1;
    let scale = Math.round(pixelScale(width, el.getBoundingClientRect().width, dpr) * dpr);
    if (options.maxStoneSize)
      scale = Math.min(scale, Math.max(1, Math.round(options.maxStoneSize * dpr / 17)));
    const size = paintPixelCanvas(source, canvas, scale, dpr, background);
    frame.style.width = `${size.width}px`;
    frame.style.height = `${size.height}px`;
    unit = size.unit;
    alignPixelCanvas(canvas, frame, size.unit);
    el.dataset.count = String(count);
  }

  function align() { if (!disposed) alignPixelCanvas(canvas, frame, unit); }
  const observer = new ResizeObserver(() => {
    if (!frameRequest) frameRequest = requestAnimationFrame(() => { frameRequest = 0; render(); });
  });
  observer.observe(el);
  image.addEventListener('load', render);
  image.src = options.side === 1 ? whiteUrl : blackUrl;
  window.addEventListener('resize', render);
  window.addEventListener('scroll', align, true);
  void document.fonts.ready.then(render);
  return {
    el,
    update(next: number) { count = Math.max(0, Math.min(slots, next)); render(); },
    dispose() {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frameRequest);
      image.removeEventListener('load', render);
      window.removeEventListener('resize', render);
      window.removeEventListener('scroll', align, true);
    },
  };
}
