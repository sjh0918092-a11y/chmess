/** 원본 한 픽셀이 화면의 정수 개 물리 픽셀이 되도록 판 전체의 배율을 고른다. */
export function pixelScale(nativeWidth: number, availableWidth: number, dpr: number): number {
  return Math.max(1, Math.floor(availableWidth * dpr / nativeWidth)) / dpr;
}

/** CSS 크기와 물리 크기가 모두 정수가 되는 출력 캔버스의 최소 단위. */
export function pixelUnit(dpr: number): { css: number; physical: number } {
  for (let css = 1; css <= 64; css++) {
    const physical = Math.round(css * dpr);
    if (Math.abs(css * dpr - physical) < .0001) return { css, physical };
  }
  return { css: 64, physical: Math.round(64 * dpr) };
}
