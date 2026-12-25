// 잠에서 깬 화면의 방 천장. 화면을 꽉 채우고, 점 하나가 언제나 물리 픽셀 하나가 되도록 그 크기에서 점무늬를 찍는다.
import photo from '../assets/ceiling.webp';
import { ditherPhoto } from './ditherPhoto';
import { h } from './dom';

/** 꿈 밖이므로 초록을 쓰지 않는다. 순백·순흑은 촘촘한 점무늬에서 눈이 아파 낮춘다. */
const LIGHT = [0x8a, 0x8a, 0x8a] as const, DARK = [0x0c, 0x0c, 0x0c] as const;
/** 전등의 가로 위치(0~1). 세로로 긴 화면에서 옆이 잘려도 전등이 남게 한다. */
const LAMP_X = 0.64;

export interface Ceiling { el: HTMLCanvasElement; dispose(): void }

/** 지는 순간 멈칫하지 않도록 미리 만들어 둔다. 문서에 붙이지 않아도 그려진다. */
export function createCeiling(): Ceiling {
  const el = h('canvas', { class: 'ceiling', width: 1, height: 1, 'aria-hidden': 'true' });
  const image = new Image();
  let request = 0;

  function draw() {
    request = 0;
    if (!image.naturalWidth) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(window.innerWidth * dpr));
    const height = Math.max(1, Math.round(window.innerHeight * dpr));
    el.width = width; el.height = height;
    // 물리 픽셀과 어긋나지 않게 CSS 크기를 캔버스 크기에서 되돌려 정한다.
    el.style.width = `${width / dpr}px`; el.style.height = `${height / dpr}px`;
    const context = el.getContext('2d', { willReadFrequently: true })!;
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const w = image.naturalWidth * scale, hh = image.naturalHeight * scale;
    const left = Math.min(0, Math.max(width - w, width / 2 - w * LAMP_X));
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, left, (height - hh) / 2, w, hh);
    const pixels = context.getImageData(0, 0, width, height);
    ditherPhoto(pixels.data, width, LIGHT, DARK);
    context.putImageData(pixels, 0, 0);
  }
  const schedule = () => { if (!request) request = requestAnimationFrame(draw); };
  image.addEventListener('load', draw, { once: true });
  image.src = photo;
  window.addEventListener('resize', schedule);

  return {
    el,
    dispose() {
      cancelAnimationFrame(request);
      window.removeEventListener('resize', schedule);
      el.remove();
    },
  };
}
