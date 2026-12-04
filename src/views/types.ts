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
  update(state: unknown, opts: ViewOptions): void;
  dispose?(): void;
}
