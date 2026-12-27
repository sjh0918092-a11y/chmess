import type { MoveEffect } from '../core/types';

export interface ViewOptions {
  interactive: boolean;
  onMove?: (move: unknown) => void;
  effect?: MoveEffect | null;
  /** 이번 갱신이 방금 둔 수라면 연출을 재생한다 */
  animate?: boolean;
  /** 강조할 수 (해설의 결정적인 수 등) */
  highlight?: unknown[];
}

export interface BoardView {
  el: HTMLElement;
  /** 판이 테두리까지 한 장의 그림이거나, 어둠 속에 뜬 물건이다. 아니면 레벨 화면이 판 뒤에 밝은 자리를 깔아 준다 */
  photo?: boolean;
  /** 그림이 밝은 자리와 크기가 다르면 그 요소. 둘레의 그늘이 여기에 맞춰진다 */
  page?: HTMLElement;
  update(state: unknown, opts: ViewOptions): void;
  /** 판이 끝난 뒤 이어지는 연출의 길이(ms). 도전의 결과 카드가 이만큼 늦게 뜬다 */
  endingTime?(): number;
  dispose?(): void;
}
