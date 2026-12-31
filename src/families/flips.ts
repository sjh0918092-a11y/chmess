// 뒤집기: 켜진 칸을 하나 골라 끄면서 다른 칸도 함께 뒤집는다. 무엇을 함께 뒤집는지가 규칙마다 다르다.
//   run     고른 칸부터 왼쪽으로 이어진 칸을 원하는 만큼 (고른 칸만도 된다)
//   pair    고른 칸과 그 왼쪽의 한 칸
//   triple  고른 칸과 그 왼쪽의 0~2칸
//   corners 고른 칸을 오른쪽 아래로 하는 직사각형의 네 귀퉁이
import type { GameFamily, Player } from '../core/types';

export type FlipRule = 'run' | 'pair' | 'triple' | 'corners';
/** on은 처음 켜진 칸. 칸은 왼쪽 위부터 0번이고, corners가 아니면 한 줄이다 */
export interface FlipsParams { rule: FlipRule; rows: number; cols: number; on: number[] }
export interface FlipsState { p: FlipsParams; lit: number; turn: Player; last: number[] }
/** 뒤집는 칸을 작은 번호부터 적는다. 마지막이 고른 칸이다 */
export type FlipsMove = number[];

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** 칸 i를 골랐을 때 둘 수 있는 수 */
function from({ rule, cols }: FlipsParams, i: number): FlipsMove[] {
  if (rule === 'corners') {
    const r = Math.floor(i / cols), c = i % cols, out: FlipsMove[] = [];
    for (let a = 0; a < r; a++) for (let b = 0; b < c; b++) out.push([a * cols + b, a * cols + c, r * cols + b, i]);
    return out;
  }
  if (rule === 'run') return range(0, i).reverse().map((a) => range(a, i));
  const pairs = i ? range(0, i - 1).map((a) => [a, i]) : [];
  if (rule === 'pair') return pairs;
  return [[i], ...pairs, ...pairs.flatMap(([a]) => range(a + 1, i - 1).map((b) => [a, b, i]))];
}
/** 고를 수 없어서 승패와 상관없는 칸은 빼고 센다 */
const matters = ({ rule, cols }: FlipsParams, i: number) => (rule === 'corners' ? i >= cols && i % cols > 0 : rule !== 'pair' || i > 0);

export const flips: GameFamily<FlipsState, FlipsMove, FlipsParams> = {
  id: 'flips',
  init(p) {
    if (p.rows * p.cols > 30 || (p.rows > 1) !== (p.rule === 'corners')) throw new RangeError('판은 30칸까지이고, 네 귀퉁이가 아니면 한 줄이어야 합니다');
    return { p, lit: p.on.reduce((m, i) => m | 1 << i, 0), turn: 0, last: [] };
  },
  key: (s) => `${s.turn}:${range(0, s.p.rows * s.p.cols - 1).reduce((m, i) => (matters(s.p, i) ? m : m & ~(1 << i)), s.lit)}`,
  toMove: (s) => s.turn,
  moves: (s) => range(0, s.p.rows * s.p.cols - 1).filter((i) => s.lit >> i & 1).flatMap((i) => from(s.p, i)),
  play(s, m) {
    const i = m[m.length - 1];
    if (!(s.lit >> i & 1) || !from(s.p, i).some((x) => x.join() === m.join())) throw new Error('뒤집을 수 없는 칸입니다');
    return { p: s.p, lit: m.reduce((lit, x) => lit ^ 1 << x, s.lit), turn: (1 - s.turn) as Player, last: m };
  },
  outcome: (s) => (flips.moves(s).length ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: m, action: 'flip', by: s.turn }),
  label: (s, m) => {
    const name = (i: number) => (s.p.rows > 1 ? String.fromCharCode(97 + i % s.p.cols) + (s.p.rows - Math.floor(i / s.p.cols)) : String(i + 1));
    if (s.p.rule === 'corners') return `${name(m[3])}-${name(m[0])}`;
    if (s.p.rule === 'run') return m.length > 1 ? `${name(m[m.length - 1])}-${name(m[0])}` : name(m[0]);
    return [...m].reverse().map(name).join(',');
  },
};
