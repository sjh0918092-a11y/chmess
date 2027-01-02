// 골절(해켄부시. 화면에서는 가지를 뼈로 그린다): 땅에 뿌리를 둔 가지 그림에서 가지 하나를 자르면, 땅과 이어지지 않게 된 가지가 모두 떨어진다.
// 자를 가지가 없는 쪽이 진다. misere면 반대로, 마지막 가지를 떨어뜨린 쪽이 진다. 가지는 꼭짓점 두 개를 잇는 선분이고, y가 0인 꼭짓점은 땅에 붙어 있다.
import type { GameFamily, Player } from '../core/types';

export interface HackenbushParams {
  /** 꼭짓점 좌표 [x, y]. y는 땅에서의 높이(위로 갈수록 큼), y = 0이면 땅 */
  nodes: [number, number][];
  /** 가지: 잇는 꼭짓점 번호 두 개. 번호(1부터)가 기보 표기다 */
  edges: [number, number][];
  /** 가지마다 자를 수 있는 쪽(두 색 나무 베기). 없으면 누구나 아무 가지나 자른다 */
  owners?: Player[];
  /** 마지막 가지를 떨어뜨린 쪽이 진다 */
  misere?: boolean;
}
export interface HackenbushState {
  p: HackenbushParams;
  /** 남은 가지 비트 마스크 */
  alive: number;
  turn: Player;
}

/** 남은 가지 중 땅과 이어진 것만 */
export function grounded(p: HackenbushParams, alive: number): number {
  const reach = p.nodes.map(([, y]) => y === 0);
  let keep = 0, grew = true;
  while (grew) {
    grew = false;
    p.edges.forEach(([a, b], i) => {
      if (!(alive >> i & 1) || (keep >> i & 1) || !(reach[a] || reach[b])) return;
      keep |= 1 << i; reach[a] = reach[b] = true; grew = true;
    });
  }
  return keep;
}

/** 지금 차례인 쪽이 가지 i를 자를 수 있는가 */
export const canCut = (s: HackenbushState, i: number) =>
  !!(s.alive >> i & 1) && (!s.p.owners || s.p.owners[i] === s.turn);

export const hackenbush: GameFamily<HackenbushState, number, HackenbushParams> = {
  id: 'hackenbush',
  init(p) {
    if (p.edges.length < 1 || p.edges.length > 30) throw new RangeError('가지는 1~30개여야 합니다');
    if (p.owners && p.owners.length !== p.edges.length) throw new Error('가지마다 주인이 있어야 합니다');
    const all = (1 << p.edges.length) - 1;
    if (grounded(p, all) !== all) throw new Error('땅과 이어지지 않은 가지가 있습니다');
    return { p, alive: all, turn: 0 };
  },
  key: (s) => `${s.turn}:${s.alive}`,
  toMove: (s) => s.turn,
  moves(s) {
    const out: number[] = [];
    s.p.edges.forEach((_, i) => { if (canCut(s, i)) out.push(i); });
    return out;
  },
  play(s, m) {
    if (!canCut(s, m)) throw new Error('자를 수 없는 가지입니다');
    return { p: s.p, alive: grounded(s.p, s.alive & ~(1 << m)), turn: (1 - s.turn) as Player };
  },
  outcome: (s) => (hackenbush.moves(s).length ? null : { winner: s.p.misere ? s.turn : (1 - s.turn) as Player }),
  effect: () => ({ action: 'cut' }),
  label: (_s, m) => String(m + 1),
};
