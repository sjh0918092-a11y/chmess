// 해체(초콜릿 쪼개기): 조각 하나를 홈을 따라 곧게 쪼개 두 조각으로 나눈다. 쪼갤 수 없는 쪽이 진다.
// 조각은 원래 판 위 자리에 그대로 두고(화면용), 국면 키는 조각 크기의 묶음만 쓴다(자리는 승패와 무관).
import type { GameFamily, Player } from '../core/types';

export interface ChocoBreakParams { rows: number; cols: number }
/** 판 위의 직사각형 조각. x·y는 왼쪽 위 칸(y는 위 행부터) */
export interface ChocoPiece { x: number; y: number; w: number; h: number }
export interface ChocoBreakState { p: ChocoBreakParams; pieces: ChocoPiece[]; turn: Player }

/**
 * 수는 쪼개는 홈 한 줄: 'v{X},{y}'는 조각의 X열 경계를 세로로(y는 그 조각의 맨 위 행),
 * 'h{Y},{x}'는 Y행 경계를 가로로(x는 그 조각의 맨 왼쪽 열). 같은 국면에서 둘 이상의 조각을 가리키지 않는다.
 */
export type ChocoCut = string;

export function parseCut(m: ChocoCut): { vertical: boolean; at: number; from: number } {
  const [at, from] = m.slice(1).split(',').map(Number);
  return { vertical: m[0] === 'v', at, from };
}

/** 이 수가 쪼개는 조각의 번호. 없으면 -1 */
export function cutPiece(s: ChocoBreakState, m: ChocoCut): number {
  const { vertical, at, from } = parseCut(m);
  return s.pieces.findIndex((q) => vertical
    ? q.y === from && q.x < at && at < q.x + q.w
    : q.x === from && q.y < at && at < q.y + q.h);
}

/** 열 이름: a~z 다음은 aa, ab …(26열이 넘는 큰 판) */
export const colName = (c: number): string =>
  (c >= 26 ? colName(Math.floor(c / 26) - 1) : '') + String.fromCharCode(97 + (c % 26));
const letter = colName;

export const chocobreak: GameFamily<ChocoBreakState, ChocoCut, ChocoBreakParams> = {
  id: 'chocobreak',
  init(p) {
    if (!Number.isInteger(p.rows) || !Number.isInteger(p.cols) || p.rows < 1 || p.cols < 1)
      throw new Error('판 크기는 양의 정수여야 합니다');
    return { p, pieces: [{ x: 0, y: 0, w: p.cols, h: p.rows }], turn: 0 };
  },
  key: (s) => `${s.turn}:${s.pieces.map((q) => (q.w < q.h ? `${q.w}x${q.h}` : `${q.h}x${q.w}`)).sort().join(' ')}`,
  toMove: (s) => s.turn,
  moves(s) {
    const out: ChocoCut[] = [];
    for (const q of s.pieces) {
      for (let X = q.x + 1; X < q.x + q.w; X++) out.push(`v${X},${q.y}`);
      for (let Y = q.y + 1; Y < q.y + q.h; Y++) out.push(`h${Y},${q.x}`);
    }
    return out;
  },
  play(s, m) {
    const i = cutPiece(s, m);
    if (i < 0) throw new Error('쪼갤 수 없는 홈입니다');
    const q = s.pieces[i];
    const { vertical, at } = parseCut(m);
    const halves: ChocoPiece[] = vertical
      ? [{ ...q, w: at - q.x }, { ...q, x: at, w: q.x + q.w - at }]
      : [{ ...q, h: at - q.y }, { ...q, y: at, h: q.y + q.h - at }];
    const pieces = [...s.pieces.slice(0, i), ...halves, ...s.pieces.slice(i + 1)];
    return { p: s.p, pieces, turn: (1 - s.turn) as Player };
  },
  // 쪼갤 홈이 없으면(모두 한 칸짜리) 차례인 쪽이 진다.
  outcome: (s) => (s.pieces.every((q) => q.w === 1 && q.h === 1) ? { winner: (1 - s.turn) as Player } : null),
  effect: () => ({ action: 'break' }),
  /**
   * 세로로 쪼개면 'c/d 1-4'(c·d열 사이, 1~4행), 가로로 쪼개면 '2/3 a-f'(2·3행 사이, a~f열).
   * 큰 판(한 변이 12칸 초과)은 수순표에 들어가도록 줄여 'ab/ac(16)'(조각의 맨 아래 행)·'22/23(aa)'(조각의 맨 왼쪽 열).
   */
  label(s, m) {
    const q = s.pieces[cutPiece(s, m)];
    const { vertical, at } = parseCut(m);
    const row = (y: number) => s.p.rows - y; // 위 행부터 센 y를 아래부터 센 행 번호로
    if (!q) return m;
    if (s.p.rows > 12 || s.p.cols > 12) return vertical
      ? `${letter(at - 1)}/${letter(at)}(${row(q.y + q.h - 1)})`
      : `${row(at)}/${row(at - 1)}(${letter(q.x)})`;
    return vertical
      ? `${letter(at - 1)}/${letter(at)} ${row(q.y + q.h - 1)}-${row(q.y)}`
      : `${row(at)}/${row(at - 1)} ${letter(q.x)}-${letter(q.x + q.w - 1)}`;
  },
};
