// 초콜릿 자르기: 홈 하나를 따라 끝에서 끝까지 자르고, 표시한 조각이 없는 쪽을 버린다. 표시한 조각만 남으면 끝난다.
import type { GameFamily, Player } from '../core/types';

/** mark는 표시한 조각의 [행, 열]. 왼쪽 위가 [0, 0]이다 */
export interface ChocobarParams { rows: number; cols: number; mark: [number, number] }
/** 남은 조각의 범위. bottom과 right는 그 줄까지 들어간다 */
export interface ChocobarState { p: ChocobarParams; top: number; bottom: number; left: number; right: number; turn: Player }
/** 홈: 행 또는 열 at과 그다음 사이 */
export interface ChocobarMove { axis: 'row' | 'col'; at: number }

export const chocobar: GameFamily<ChocobarState, ChocobarMove, ChocobarParams> = {
  id: 'chocobar',
  init(p) {
    const [r, c] = p.mark;
    if (r < 0 || c < 0 || r >= p.rows || c >= p.cols) throw new RangeError('표시한 조각은 판 안에 있어야 합니다');
    return { p, top: 0, bottom: p.rows - 1, left: 0, right: p.cols - 1, turn: 0 };
  },
  key: (s) => `${s.turn}:${s.top},${s.bottom},${s.left},${s.right}`,
  toMove: (s) => s.turn,
  moves: (s) => [
    ...Array.from({ length: s.bottom - s.top }, (_, i): ChocobarMove => ({ axis: 'row', at: s.top + i })),
    ...Array.from({ length: s.right - s.left }, (_, i): ChocobarMove => ({ axis: 'col', at: s.left + i })),
  ],
  play(s, { axis, at }) {
    const row = axis === 'row', [low, high] = row ? [s.top, s.bottom] : [s.left, s.right];
    if (at < low || at >= high) throw new Error('자를 수 없는 홈입니다');
    const before = s.p.mark[row ? 0 : 1] <= at, turn = (1 - s.turn) as Player;
    if (row) return { ...s, turn, ...(before ? { bottom: at } : { top: at + 1 }) };
    return { ...s, turn, ...(before ? { right: at } : { left: at + 1 }) };
  },
  outcome: (s) => (s.top === s.bottom && s.left === s.right ? { winner: (1 - s.turn) as Player } : null),
  effect: (s) => ({ action: 'cut', by: s.turn }),
  label: (s, m) => (m.axis === 'row' ? `${s.p.rows - m.at}-${s.p.rows - m.at - 1}` : `${String.fromCharCode(97 + m.at)}-${String.fromCharCode(98 + m.at)}`),
};
