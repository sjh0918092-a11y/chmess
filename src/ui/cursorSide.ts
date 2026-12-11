// 마우스 커서 색 = 지금 돌을 놓는 손의 색 (선공 검은색, 후공 흰색).
// 기본 색은 따로 없고, 바뀔 때만 바꾼다: 혼자 두기는 보이는 판의 차례, 라플라스와의 대국은 고른 진영.
// 대국이 끝나거나 다른 화면으로 가도 마지막 색을 그대로 둔다. 처음 켜면 검은색.
import type { Player } from '../core/types';

export function setCursorSide(side: Player): void {
  document.documentElement.classList.toggle('cursor-white', side === 1);
}
