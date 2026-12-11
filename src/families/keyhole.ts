import type { GameFamily, Player } from '../core/types';

export interface KeyholeParams {
  rows: number;
  cols: number;
  /**
   * 열쇠와 구멍 2: 가로·세로·대각선 여덟 방향으로 한 칸씩 옮기고, 지나온 칸으로는 못 간다.
   * 옮긴 뒤에도 지나오지 않은 칸을 따라 열쇠구멍까지 가는 길이 남아 있어야 한다.
   */
  omni?: boolean;
}
/** visited: 열쇠가 지나온 칸(시작 칸·지금 칸 포함)의 비트 마스크. omni에서만 쓴다. */
export interface KeyholeState { p: KeyholeParams; at: number; turn: Player; visited: number }

const bit = (i: number) => 2 ** i;
const has = (mask: number, i: number) => Math.floor(mask / bit(i)) % 2 === 1;

function neighbors(p: KeyholeParams, at: number): number[] {
  const row = Math.floor(at / p.cols), col = at % p.cols;
  const out: number[] = [];
  for (const [dr, dc] of [[0, 1], [-1, 0], [-1, 1], [0, -1], [1, 0], [1, 1], [-1, -1], [1, -1]]) {
    const r = row + dr, c = col + dc;
    if (r >= 0 && c >= 0 && r < p.rows && c < p.cols) out.push(r * p.cols + c);
  }
  return out;
}

/** 지나오지 않은 칸만 밟아 at에서 열쇠구멍까지 갈 수 있는가 */
function pathToGoal(p: KeyholeParams, at: number, visited: number): boolean {
  const goal = p.cols - 1;
  if (at === goal) return true;
  const seen = new Set<number>([at]);
  const stack = [at];
  while (stack.length) {
    for (const n of neighbors(p, stack.pop()!)) {
      if (seen.has(n) || has(visited, n)) continue;
      if (n === goal) return true;
      seen.add(n);
      stack.push(n);
    }
  }
  return false;
}

export const keyhole: GameFamily<KeyholeState, number, KeyholeParams> = {
  id: 'keyhole',
  init(p) {
    if (!Number.isInteger(p.rows) || !Number.isInteger(p.cols) || p.rows < 1 || p.cols < 1)
      throw new Error('판 크기는 양의 정수여야 합니다');
    if (p.omni && p.rows * p.cols > 48)
      throw new Error('열쇠와 구멍 2는 지나온 칸을 정수 하나에 담으므로 48칸까지만 지원합니다');
    const at = (p.rows - 1) * p.cols;
    return { p, at, turn: 0, visited: bit(at) };
  },
  key: (s) => s.p.omni ? `${s.turn}:${s.at}:${s.visited}` : `${s.turn}:${s.at}`,
  toMove: (s) => s.turn,
  moves(s) {
    if (keyhole.outcome(s)) return [];
    if (s.p.omni) {
      return neighbors(s.p, s.at).filter((n) =>
        !has(s.visited, n) && pathToGoal(s.p, n, s.visited + bit(n)));
    }
    const row = Math.floor(s.at / s.p.cols), col = s.at % s.p.cols;
    const moves: number[] = [];
    if (col + 1 < s.p.cols) moves.push(s.at + 1);
    if (row > 0) moves.push(s.at - s.p.cols);
    if (row > 0 && col + 1 < s.p.cols) moves.push(s.at - s.p.cols + 1);
    return moves;
  },
  play(s, at) {
    if (!keyhole.moves(s).includes(at)) throw new Error('옮길 수 없는 칸입니다');
    return { p: s.p, at, turn: (1 - s.turn) as Player, visited: s.visited + bit(at) };
  },
  outcome: (s) => s.at === s.p.cols - 1 ? { winner: (1 - s.turn) as Player } : null,
  effect: (_before, at) => ({ placed: [at], action: 'move' }),
  label: (s, at) => String.fromCharCode(97 + at % s.p.cols) + String(s.p.rows - Math.floor(at / s.p.cols)),
};

/** 열쇠가 지나온 칸인가 (화면 표시용) */
export const keyholeVisited = (s: KeyholeState, i: number) => !!s.p.omni && has(s.visited, i);
