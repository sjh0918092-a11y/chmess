import { pixelUnit } from '../core/pixelScale';

/** 가상 판을 정수 물리 픽셀로 한 번 확대하고, 브라우저가 다시 축소하지 않도록 출력한다. */
export function paintPixelCanvas(source: HTMLCanvasElement, canvas: HTMLCanvasElement,
  scale: number, dpr: number, background: string) {
  const unit = pixelUnit(dpr);
  const pixelWidth = source.width * scale, pixelHeight = source.height * scale;
  const width = Math.ceil(pixelWidth / unit.physical) * unit.physical;
  const height = Math.ceil(pixelHeight / unit.physical) * unit.physical;
  const left = Math.floor((width - pixelWidth) / 2), top = Math.floor((height - pixelHeight) / 2);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  Object.assign(canvas.style, {
    width: `${width / unit.physical * unit.css}px`, height: `${height / unit.physical * unit.css}px`,
    left: `${-left / dpr}px`, top: `${-top / dpr}px`, imageRendering: 'auto',
  });
  Object.assign(canvas.dataset, {
    pixelScale: String(scale), paddingLeft: String(left), paddingTop: String(top),
    sourceWidth: String(source.width), sourceHeight: String(source.height),
  });
  const output = canvas.getContext('2d')!;
  output.imageSmoothingEnabled = false;
  output.fillStyle = background;
  output.fillRect(0, 0, width, height);
  output.drawImage(source, left, top, pixelWidth, pixelHeight);
  return { width: pixelWidth / dpr, height: pixelHeight / dpr, unit: unit.css };
}

/** 캔버스와 그 주변 요소를 하나의 출력 격자에 정렬한다. */
export function alignPixelCanvas(canvas: HTMLCanvasElement, anchor: HTMLElement, unit: number) {
  anchor.style.left = anchor.style.top = '';
  const rect = canvas.getBoundingClientRect();
  // 브라우저는 문서 좌표에서 먼저 그린 뒤 스크롤하므로 문서의 픽셀 격자에 맞춘다.
  const left = rect.left + window.scrollX, top = rect.top + window.scrollY;
  anchor.style.left = `${Math.round(left / unit) * unit - left}px`;
  anchor.style.top = `${Math.round(top / unit) * unit - top}px`;
}
