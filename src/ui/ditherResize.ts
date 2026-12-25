// 디더링된 2색 그림을 그대로 줄이면 점무늬가 뭉개진다. 명암을 되살린 뒤 목표 크기에서 점무늬를 다시 찍는다.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Rgb = [number, number, number];

/** 불투명한 점은 light·dark 두 색이어야 한다. 원본과 높이가 같으면 그대로 복사한다. */
export function ditherResize(image: HTMLImageElement | HTMLCanvasElement, height: number, light: Rgb, dark: Rgb): HTMLCanvasElement {
  const sw = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const sh = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  const ratio = sh / height;
  const width = Math.max(1, Math.round(sw / ratio));
  const canvas = document.createElement('canvas');
  const source = document.createElement('canvas');
  source.width = sw; source.height = sh;
  const sourceContext = source.getContext('2d')!;
  sourceContext.drawImage(image, 0, 0);
  if (height === sh) return source;

  const from = sourceContext.getImageData(0, 0, sw, sh).data;
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d')!;
  const out = context.createImageData(width, height);
  const sigma = Math.max(1.3, ratio * 0.7); // 4×4 점무늬가 회색으로 섞일 만큼
  const radius = Math.ceil(sigma * 2.5);
  const middle = (light[0] + dark[0]) / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cx = (x + 0.5) * sw / width - 0.5, cy = (y + 0.5) * ratio - 0.5;
      // 윤곽은 흐리지 않도록 가장 가까운 점의 투명도를 따른다.
      const nx = Math.min(sw - 1, Math.max(0, Math.round(cx))), ny = Math.min(sh - 1, Math.max(0, Math.round(cy)));
      if (from[(ny * sw + nx) * 4 + 3] < 128) continue;
      let sum = 0, weights = 0;
      for (let sy = Math.max(0, ny - radius); sy <= Math.min(sh - 1, ny + radius); sy++) {
        for (let sx = Math.max(0, nx - radius); sx <= Math.min(sw - 1, nx + radius); sx++) {
          const i = (sy * sw + sx) * 4;
          if (from[i + 3] < 128) continue;
          const weight = Math.exp(-((sx - cx) ** 2 + (sy - cy) ** 2) / (2 * sigma * sigma));
          weights += weight;
          if (from[i] > middle) sum += weight;
        }
      }
      const color = sum / weights > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? light : dark;
      out.data.set([...color, 255], (y * width + x) * 4);
    }
  }
  context.putImageData(out, 0, 0);
  return canvas;
}
