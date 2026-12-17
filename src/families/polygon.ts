// 다각형 자르기: 볼록 n각형에 서로 엇갈리지 않는 대각선을 번갈아 긋는다. 더 그을 수 없는 쪽이 진다.
// 꼭짓점은 위쪽 꼭짓점을 1로 해서 시계 방향으로 1~n번을 붙인다(안에서는 0부터).
import type { GameFamily, Player } from '../core/types';

export interface PolygonParams { n: number }
export interface PolygonState {
  p: PolygonParams;
  turn: Player;
  /** 그은 대각선. 각 [a, b]는 a < b인 꼭짓점 번호(0부터), 그은 순서대로 */
  diags: [number, number][];
}
/** 수는 잇는 두 꼭짓점의 번호(1부터)를 작은 쪽부터 'a-b'로 쓴다. 기보 표기와 같다 */
export type PolygonMove = string;

export const polygonMove = (a: number, b: number): PolygonMove =>
  a < b ? `${a + 1}-${b + 1}` : `${b + 1}-${a + 1}`;

export function parseDiagonal(m: PolygonMove): [number, number] | null {
  const hit = /^(\d+)-(\d+)$/.exec(m);
  if (!hit) return null;
  const a = Number(hit[1]) - 1, b = Number(hit[2]) - 1;
  return a < b ? [a, b] : [b, a];
}

/** 볼록 다각형의 두 대각선은 끝점이 원 둘레에서 번갈아 놓일 때만 엇갈린다(끝점을 공유하면 엇갈리지 않음) */
export const crosses = ([a, b]: [number, number], [c, d]: [number, number]) =>
  (a < c && c < b && b < d) || (c < a && a < d && d < b);

/** 대각선 [a, b](a < b)를 지금 그을 수 있는가 */
export function canDraw(s: PolygonState, a: number, b: number): boolean {
  const n = s.p.n;
  if (!(Number.isInteger(a) && Number.isInteger(b) && 0 <= a && a < b && b < n)) return false;
  if (b - a === 1 || (a === 0 && b === n - 1)) return false; // 변
  return s.diags.every(([c, d]) => !(c === a && d === b) && !crosses([a, b], [c, d]));
}

export const polygon: GameFamily<PolygonState, PolygonMove, PolygonParams> = {
  id: 'polygon',
  init(p) {
    if (!Number.isInteger(p.n) || p.n < 4) throw new Error('꼭짓점은 4개 이상인 정수여야 합니다');
    return { p, turn: 0, diags: [] };
  },
  key: (s) => `${s.turn}:${s.diags.map(([a, b]) => `${a}-${b}`).sort().join(' ')}`,
  toMove: (s) => s.turn,
  moves(s) {
    const out: PolygonMove[] = [];
    for (let a = 0; a < s.p.n; a++)
      for (let b = a + 2; b < s.p.n; b++) if (canDraw(s, a, b)) out.push(polygonMove(a, b));
    return out;
  },
  isLegal(s, m) {
    const d = parseDiagonal(m);
    return !!d && canDraw(s, d[0], d[1]);
  },
  play(s, m) {
    const d = parseDiagonal(m);
    if (!d || !canDraw(s, d[0], d[1])) throw new Error('그을 수 없는 대각선입니다');
    return { p: s.p, turn: (1 - s.turn) as Player, diags: [...s.diags, d] };
  },
  // 대각선을 다 그으면 삼각분할이 되고, 그 대각선 수는 언제나 n − 3개다.
  outcome: (s) => (polygon.moves(s).length === 0 ? { winner: (1 - s.turn) as Player } : null),
  effect: (_before, _m, after) => ({ action: 'cut', by: (1 - after.turn) as Player }),
  label: (_s, m) => m,
};
