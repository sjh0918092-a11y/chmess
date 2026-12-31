// 충돌: 로봇 하나를 번호가 더 낮은 구역으로 옮긴다. 이미 로봇이 있으면 둘 다 사라지고, 0번 구역은 폐기장이다.
import type { GameFamily, Player } from '../core/types';
import { collide, type TokenMove, type TokenState } from './tokens';

/** 구역은 0번부터 zones번까지 있다 */
export interface RobotsParams { zones: number; robots: number[] }

export const robots: GameFamily<TokenState, TokenMove, RobotsParams> = {
  id: 'robots',
  init(p) {
    if (new Set(p.robots).size !== p.robots.length || p.robots.some((r) => !Number.isInteger(r) || r < 1 || r > p.zones)) throw new RangeError('로봇은 1번 이상의 구역에 하나씩 두어야 합니다');
    return { at: [...p.robots].sort((a, b) => a - b), turn: 0, last: -1 };
  },
  key: (s) => `${s.turn}:${s.at.join(',')}`,
  toMove: (s) => s.turn,
  moves: (s) => s.at.flatMap((from) => Array.from({ length: from }, (_, k) => ({ from, to: from - k - 1 }))),
  play(s, m) {
    if (!s.at.includes(m.from) || m.to < 0 || m.to >= m.from) throw new Error('옮길 수 없는 구역입니다');
    return collide(s, m, 0);
  },
  outcome: (s) => (s.at.length ? null : { winner: (1 - s.turn) as Player }),
  effect: (s, m) => ({ placed: [m.to], action: 'move', by: s.turn }),
  label: (_s, m) => `${m.from}-${m.to}`,
};
