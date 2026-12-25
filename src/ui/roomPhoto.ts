// 잠에서 깬 화면의 사진. 화면을 꽉 채우고, 점 하나가 언제나 물리 픽셀 하나가 되도록 그 크기에서 점무늬를 찍는다.
import { ditherPhoto } from './ditherPhoto';
import { h } from './dom';

/** 꿈 밖이므로 초록을 쓰지 않는다. 순백·순흑은 촘촘한 점무늬에서 눈이 아파 낮춘다. */
const LIGHT = [0x8a, 0x8a, 0x8a] as const, DARK = [0x0c, 0x0c, 0x0c] as const;

/** 사진이 화면에 놓인 자리(물리 픽셀). 사진의 점 (x, y)는 (left + x * scale, top + y * scale)에 있다. */
export interface Placement { width: number; height: number; scale: number; left: number; top: number }
export interface RoomPhoto { el: HTMLCanvasElement; dispose(): void }

/** 화면을 꽉 채우게 놓는다. 옆이 잘리면 focusX(0~1)가 되도록 가운데에 오게 한다. */
export function placePhoto(width: number, height: number, w: number, h: number, focusX: number): Placement {
  const scale = Math.max(width / w, height / h);
  return { width, height, scale, left: Math.min(0, Math.max(width - w * scale, width / 2 - w * scale * focusX)), top: (height - h * scale) / 2 };
}

/** 쓰는 순간 멈칫하지 않도록 미리 만들어 둔다. 문서에 붙이지 않아도 그려진다. */
export function createRoomPhoto(photo: string, focusX: number, onPlace?: (at: Placement) => void): RoomPhoto {
  const el = h('canvas', { class: 'room-photo', width: 1, height: 1, 'aria-hidden': 'true' });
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
    const at = placePhoto(width, height, image.naturalWidth, image.naturalHeight, focusX);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, at.left, at.top, image.naturalWidth * at.scale, image.naturalHeight * at.scale);
    const pixels = context.getImageData(0, 0, width, height);
    ditherPhoto(pixels.data, width, LIGHT, DARK);
    context.putImageData(pixels, 0, 0);
    onPlace?.(at);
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
