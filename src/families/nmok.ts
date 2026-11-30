// n목 계열: 격자에 번갈아 돌을 놓고 k개를 한 줄로 먼저 만들면 승리.
// 선택 규칙: 끼워 잡기 (방금 놓은 돌과 내 돌 사이에 낀 상대 돌 하나를 제거).
import type { GameFamily, MoveEffect, Outcome, Player } from '../core/types';

export interface NmokParams {
  rows: number;
  cols: number;
  k: number;
  /** 끼워 잡기 사용 여부 */
  capture?: boolean;
  /** 대각선 방향으로도 잡는지 */
  captureDiagonal?: boolean;
  /** 미리 놓인 돌: [칸 번호, 주인] */
  preset?: [number, Player][];
}

export interface NmokState {
  p: NmokParams;
  cells: Int8Array; // -1 빈칸, 0 선공, 1 후공
  turn: Player;
  winner: Player | -1;
  line: number[] | null;
}

const ORTHO: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const DIAG: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const LINE_DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1]];

function findLine(s: NmokState, who: Player): number[] | null {
  const { rows, cols, k } = s.p;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      for (const [dr, dc] of LINE_DIRS) {
        const cells: number[] = [];
        for (let i = 0; i < k; i++) {
          const rr = r + dr * i, cc = c + dc * i;
          if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) break;
          const idx = rr * cols + cc;
          if (s.cells[idx] !== who) break;
          cells.push(idx);
        }
        if (cells.length === k) return cells;
      }
  return null;
}

function captures(s: NmokState, at: number, who: Player): number[] {
  const { rows, cols } = s.p;
  const r = Math.floor(at / cols), c = at % cols;
  const dirs = s.p.captureDiagonal ? [...ORTHO, ...DIAG] : ORTHO;
  const out: number[] = [];
  for (const [dr, dc] of dirs) {
    const r1 = r + dr, c1 = c + dc, r2 = r + 2 * dr, c2 = c + 2 * dc;
    if (r2 < 0 || r2 >= rows || c2 < 0 || c2 >= cols) continue;
    const i1 = r1 * cols + c1, i2 = r2 * cols + c2;
    if (s.cells[i1] === 1 - who && s.cells[i2] === who) out.push(i1);
  }
  return out;
}

export function cellName(p: NmokParams, idx: number): string {
  const r = Math.floor(idx / p.cols), c = idx % p.cols;
  return String.fromCharCode(97 + c) + String(p.rows - r);
}

export const nmok: GameFamily<NmokState, number, NmokParams> = {
  id: 'nmok',
  canDraw: true,
  repetitionLimit: 3,

  init(p) {
    const cells = new Int8Array(p.rows * p.cols).fill(-1);
    for (const [i, who] of p.preset ?? []) cells[i] = who;
    return { p, cells, turn: 0, winner: -1, line: null };
  },

  key: (s) => s.turn + ':' + Array.from(s.cells, (v) => (v < 0 ? '.' : v)).join('') + (s.winner >= 0 ? '!' + s.winner : ''),
  toMove: (s) => s.turn,

  moves(s) {
    if (s.winner >= 0) return [];
    const out: number[] = [];
    for (let i = 0; i < s.cells.length; i++) if (s.cells[i] < 0) out.push(i);
    return out;
  },

  play(s, m) {
    const cells = s.cells.slice();
    const next: NmokState = { p: s.p, cells, turn: (1 - s.turn) as Player, winner: -1, line: null };
    cells[m] = s.turn;
    if (s.p.capture) for (const i of captures(next, m, s.turn)) cells[i] = -1;
    const line = findLine(next, s.turn);
    if (line) { next.winner = s.turn; next.line = line; }
    return next;
  },

  outcome(s): Outcome | null {
    if (s.winner >= 0) return { winner: s.winner as Player };
    for (let i = 0; i < s.cells.length; i++) if (s.cells[i] < 0) return null;
    return { draw: true };
  },

  effect(before, m, after): MoveEffect {
    const captured: number[] = [];
    for (let i = 0; i < before.cells.length; i++)
      if (before.cells[i] >= 0 && after.cells[i] < 0) captured.push(i);
    return { placed: [m], captured, line: after.line ?? undefined };
  },

  label: (s, m) => cellName(s.p, m),
};
