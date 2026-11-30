// 돌 주워서 던지기 계열.
// 땅에 돌이 있고, 두 사람은 체력과 주머니를 가진다. 자기 차례에 둘 중 하나를 한다.
// - 줍기: 땅에서 돌 take개를 주머니로 (땅에 그보다 적으면 남은 것 전부)
// - 던지기: 주머니의 돌 하나를 상대에게 던져 체력 1을 깎는다. 던진 돌은 상대 주머니로 간다.
// 체력이 0이 되거나, 자기 차례에 땅에 돌이 없으면 패배.
import type { GameFamily, Outcome, Player } from '../core/types';

export interface StoneThrowParams {
  ground: number;
  take: number;
  hp: number;
}

export interface StoneThrowState {
  p: StoneThrowParams;
  ground: number;
  pocket: [number, number];
  hp: [number, number];
  turn: Player;
}

export type StoneThrowMove = 'take' | 'throw';

export const stonethrow: GameFamily<StoneThrowState, StoneThrowMove, StoneThrowParams> = {
  id: 'stonethrow',
  canDraw: false,

  init: (p) => ({ p, ground: p.ground, pocket: [0, 0], hp: [p.hp, p.hp], turn: 0 }),
  key: (s) => `${s.turn}:${s.ground}:${s.pocket[0]},${s.pocket[1]}:${s.hp[0]},${s.hp[1]}`,
  toMove: (s) => s.turn,

  moves(s) {
    if (stonethrow.outcome(s)) return [];
    const out: StoneThrowMove[] = [];
    if (s.ground > 0) out.push('take');
    if (s.pocket[s.turn] > 0) out.push('throw');
    return out;
  },

  play(s, m) {
    const me = s.turn, you = (1 - me) as Player;
    const pocket: [number, number] = [s.pocket[0], s.pocket[1]];
    const hp: [number, number] = [s.hp[0], s.hp[1]];
    let ground = s.ground;
    if (m === 'take') {
      const k = Math.min(s.p.take, ground);
      ground -= k; pocket[me] += k;
    } else {
      pocket[me] -= 1; pocket[you] += 1; hp[you] -= 1;
    }
    return { p: s.p, ground, pocket, hp, turn: you };
  },

  outcome(s): Outcome | null {
    if (s.hp[0] <= 0) return { winner: 1 };
    if (s.hp[1] <= 0) return { winner: 0 };
    if (s.ground <= 0) return { winner: (1 - s.turn) as Player };
    return null;
  },

  effect: (before, m) => ({ action: m, by: before.turn }),

  label: (_s, m) => (m === 'take' ? '줍기' : '던지기'),
};
