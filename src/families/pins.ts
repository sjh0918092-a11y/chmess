// 콘(파일 이름은 처음 소재인 볼링핀에서 왔다): 한 줄로 선 콘 가운데 하나, 또는 바로 옆에 붙어 선 둘을 쓰러뜨린다.
import type { GameFamily, Player } from '../core/types';

/** I는 선 콘, .은 처음부터 빈자리 */
export interface PinsParams { row: string }
export interface PinsState { row: string; turn: Player; last: number[] }
export interface PinsMove { at: number; count: 1 | 2 }

export const pins: GameFamily<PinsState, PinsMove, PinsParams> = {
  id: 'pins',
  init(p) {
    if (!/^[I.]{1,20}$/.test(p.row)) throw new RangeError('줄은 I와 .으로 된 1~20자리여야 합니다');
    return { row: p.row, turn: 0, last: [] };
  },
  key: (s) => `${s.turn}:${s.row}`,
  toMove: (s) => s.turn,
  moves: (s) => [...s.row].flatMap((c, at): PinsMove[] => (c !== 'I' ? [] : s.row[at + 1] === 'I' ? [{ at, count: 1 }, { at, count: 2 }] : [{ at, count: 1 }])),
  play(s, { at, count }) {
    if (s.row.slice(at, at + count) !== 'I'.repeat(count)) throw new Error('쓰러뜨릴 수 없는 콘입니다');
    return { row: s.row.slice(0, at) + '.'.repeat(count) + s.row.slice(at + count), turn: (1 - s.turn) as Player, last: count === 2 ? [at, at + 1] : [at] };
  },
  outcome: (s) => (s.row.includes('I') ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ action: 'take', by: s.turn, captured: m.count === 2 ? [m.at, m.at + 1] : [m.at] }),
  label: (_s, m) => (m.count === 2 ? `${m.at + 1}-${m.at + 2}` : String(m.at + 1)),
};
