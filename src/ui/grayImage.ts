// 회색 그림(사진·렌더)을 불러와 0~1 값으로 읽는다. 점무늬는 쓰는 쪽에서 화면 크기에 맞춰 찍는다.

/** 회색 그림 한 장(0~1). alpha는 오려 낸 물체에만 쓴다 */
export interface Gray { width: number; height: number; value: Float32Array; alpha: Float32Array }

export async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** width×height 크기로 줄여 읽는다(기본은 원본 크기). */
export function readGray(image: HTMLImageElement, width = image.naturalWidth, height = image.naturalHeight): Gray {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  const value = new Float32Array(width * height), alpha = new Float32Array(width * height);
  for (let i = 0; i < value.length; i++) { value[i] = data[i * 4] / 255; alpha[i] = data[i * 4 + 3] / 255; }
  return { width, height, value, alpha };
}
