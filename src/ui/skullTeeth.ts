/** 한 턱의 치아를 중앙 쪽에 고르게 놓는다. 빠진 자리는 기보를 되돌려도 같다. */
export function toothSlots(pile: number, capacity: number): string[] {
  if (!Number.isInteger(capacity) || capacity < 0 || capacity > 14) throw new RangeError('한 턱에는 이빨을 0~14개 놓을 수 있습니다');
  const inset = Math.min(2, Math.floor((14 - capacity) / 2));
  return Array.from({ length: capacity }, (_, i) => {
    let n = capacity === 1 ? 7 : 1 + inset + Math.round(i * (13 - 2 * inset) / (capacity - 1));
    // 다섯 아랫니의 오른쪽 어금니는 겹치지 않는 13번 조각을 원래 위치에 쓴다.
    if (pile === 1 && capacity === 5 && n === 12) n = 13;
    return `tooth_${pile === 0 ? 'upper' : 'lower'}_${String(n).padStart(2, '0')}`;
  });
}

/** 늘 화면 왼쪽부터 뽑는다. 남은 치아만 돌려준다. */
export function remainingTeeth(pile: number, capacity: number, count: number): string[] {
  return toothSlots(pile, capacity).slice(capacity - count);
}
