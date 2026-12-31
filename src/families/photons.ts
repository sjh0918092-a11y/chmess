// 에너지 충돌: 회로의 광자 하나를 화살표 하나를 따라 옮긴다. 다른 광자를 만나면 둘 다 사라지고, 마지막 지점은 출구다.
import type { GameFamily, Player } from '../core/types';
import { collide, type TokenMove, type TokenState } from './tokens';

/** nodes는 지점의 자리, edges는 화살표다. 화살표는 늘 번호가 큰 쪽으로 가서 돌아오지 않는다 */
export interface PhotonsParams { nodes: [number, number][]; edges: [number, number][]; photons: number[]; /** 겹쳐도 사라지지 않는다 */ overlap?: boolean }
export interface PhotonsState extends TokenState { p: PhotonsParams }

const name = (i: number) => String.fromCharCode(65 + i);

export const photons: GameFamily<PhotonsState, TokenMove, PhotonsParams> = {
  id: 'photons',
  init(p) {
    const exit = p.nodes.length - 1;
    if (p.edges.some(([a, b]) => a >= b || b > exit)) throw new RangeError('화살표는 번호가 큰 지점으로만 갈 수 있습니다');
    if (p.nodes.some((_, i) => i !== exit && !p.edges.some(([a]) => a === i))) throw new RangeError('출구가 아닌 지점에는 나가는 화살표가 있어야 합니다');
    if ((!p.overlap && new Set(p.photons).size !== p.photons.length) || p.photons.some((x) => x < 0 || x >= exit)) throw new RangeError('광자는 출구가 아닌 지점에 하나씩 두어야 합니다');
    return { p, at: [...p.photons].sort((a, b) => a - b), turn: 0, last: -1 };
  },
  key: (s) => `${s.turn}:${s.at.join(',')}`,
  toMove: (s) => s.turn,
  moves: (s) => [...new Set(s.at)].flatMap((from) => s.p.edges.filter(([a]) => a === from).map(([, to]) => ({ from, to }))),
  play(s, m) {
    if (!s.at.includes(m.from) || !s.p.edges.some(([a, b]) => a === m.from && b === m.to)) throw new Error('옮길 수 없는 지점입니다');
    if (s.p.overlap) {
      const at = [...s.at];
      at.splice(at.indexOf(m.from), 1);
      if (m.to !== s.p.nodes.length - 1) at.push(m.to);
      return { p: s.p, at: at.sort((a, b) => a - b), turn: (1 - s.turn) as Player, last: m.to };
    }
    return { p: s.p, ...collide(s, m, s.p.nodes.length - 1) };
  },
  outcome: (s) => (s.at.length ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [m.to], action: 'move', by: s.turn }),
  label: (_s, m) => `${name(m.from)}-${name(m.to)}`,
};
