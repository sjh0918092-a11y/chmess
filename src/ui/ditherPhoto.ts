// 회색 사진(ceiling.webp)을 화면 픽셀 크기에 맞춰 두 색 점무늬로 찍는다.
// 이미 점무늬인 그림을 다시 찍는 ditherResize와 달리 원본이 회색이라 한 점씩 비교만 하면 된다.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Rgb = readonly [number, number, number];

/** 사진이 어두워서 밝기를 올린다. */
export const GAIN = 1.7;
/** 밝기 상한. 블라인드의 흰 줄이 천장보다 튀지 않게 한다. */
export const CAP = 0.55;

/** RGBA 픽셀을 제자리에서 두 색으로 바꾼다. 회색 사진이므로 빨강 값만 본다. */
export function ditherPhoto(data: Uint8ClampedArray, width: number, light: Rgb, dark: Rgb) {
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const x = p % width, y = (p - x) / width;
    const value = Math.min(CAP, data[i] / 255 * GAIN);
    const color = value > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? light : dark;
    data[i] = color[0]; data[i + 1] = color[1]; data[i + 2] = color[2]; data[i + 3] = 255;
  }
}
