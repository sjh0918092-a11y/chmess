// 여우와 사냥개: 선공은 여우 하나를 대각선 네 방향으로, 후공은 사냥개 하나를 아래쪽 대각선 두 방향으로 한 칸 옮긴다.
// 여우가 맨 윗줄에 닿으면 이기고, 자기 차례에 움직일 수 없는 쪽은 진다. 사냥개는 물러나지 못하므로 판은 반드시 끝난다.
import type { GameFamily, Player } from '../core/types';

/** size는 홀수. 사냥개는 맨 윗줄의 한 칸 걸러 한 칸에, 여우는 맨 아랫줄 가운데에서 시작한다. */
export interface FoxParams { size: number }
export interface FoxState { p: FoxParams; fox: number; hounds: number[]; turn: Player; last: number }
export interface FoxMove { from: number; to: number }

/** 말이 다닐 수 있는 칸. 대각선으로만 움직이므로 판의 절반만 쓴다. */
export const foxCell = (size: number, i: number) => (Math.floor(i / size) + i % size) % 2 === 0;

const name = (p: FoxParams, i: number) => String.fromCharCode(97 + i % p.size) + (p.size - Math.floor(i / p.size));

function steps(s: FoxState, from: number, rows: number[]): FoxMove[] {
  const n = s.p.size, r = Math.floor(from / n), c = from % n;
  const out: FoxMove[] = [];
  for (const dr of rows) for (const dc of [-1, 1]) {
    const to = (r + dr) * n + c + dc;
    if (r + dr < 0 || r + dr >= n || c + dc < 0 || c + dc >= n) continue;
    if (to !== s.fox && !s.hounds.includes(to)) out.push({ from, to });
  }
  return out;
}

export const foxhounds: GameFamily<FoxState, FoxMove, FoxParams> = {
  id: 'foxhounds',
  init(p) {
    if (!Number.isInteger(p.size) || p.size < 3 || p.size > 7 || (p.size - 1) % 4 !== 0)
      throw new RangeError('여우가 아랫줄 가운데에 설 수 있는 5×5 판만 지원합니다');
    return { p, fox: (p.size - 1) * p.size + (p.size - 1) / 2, turn: 0, last: -1,
      hounds: Array.from({ length: (p.size + 1) / 2 }, (_, i) => 2 * i) };
  },
  key: (s) => `${s.turn}:${s.fox}:${s.hounds.join(',')}`,
  toMove: (s) => s.turn,
  moves(s) {
    if (s.fox < s.p.size) return [];
    return s.turn === 0 ? steps(s, s.fox, [-1, 1]) : s.hounds.flatMap((h) => steps(s, h, [1]));
  },
  play(s, m) {
    if (!foxhounds.moves(s).some((x) => x.from === m.from && x.to === m.to)) throw new Error('옮길 수 없는 칸입니다');
    const turn = (1 - s.turn) as Player;
    if (s.turn === 0) return { ...s, fox: m.to, turn, last: m.to };
    return { ...s, hounds: s.hounds.map((h) => (h === m.from ? m.to : h)).sort((a, b) => a - b), turn, last: m.to };
  },
  outcome(s) {
    if (s.fox < s.p.size) return { winner: 0 };
    return foxhounds.moves(s).length ? null : { winner: (1 - s.turn) as Player };
  },
  effect: (s, m) => ({ placed: [m.to], action: 'move', by: s.turn }),
  label: (s, m) => `${name(s.p, m.from)}-${name(s.p, m.to)}`,
};
