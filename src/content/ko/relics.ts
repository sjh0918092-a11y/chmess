// 유물의 이름과 효과. 한 문장으로 설명되지 않으면 유물을 뺀다.
import type { RelicId } from '../../run/relics';
import { FUSE_COST, RED_BULB_SOUL, TANK_SOUL } from '../../run/rules';

export const relicTexts: Record<RelicId, { name: string; effect: string }> = {
  idleGear: { name: '공회전 톱니', effect: '판마다 첫 연습이 공짜다.' },
  looseScrew: { name: '헐거운 나사', effect: '연습에서 이기면 같은 판의 다음 연습이 공짜다.' },
  safetyPin: { name: '안전핀', effect: '판마다 한 번, 연습 없이 도전해 져도 영혼을 잃지 않는다.' },
  redBulb: { name: '빨간 전구', effect: `영혼이 ${RED_BULB_SOUL} 이하일 때 이기면 영혼을 두 배로 받는다.` },
  spareTank: { name: '보조 탱크', effect: `영혼을 ${TANK_SOUL} 더 담을 수 있다.` },
  funnel: { name: '깔때기', effect: '넘친 영혼을 모아 유물 값으로 쓴다.' },
  idleLever: { name: '헛도는 레버', effect: '층마다 첫 리롤이 공짜다.' },
  practiceSlip: { name: '연습 전표', effect: '연습 두 번이 공짜다.' },
  fuse: { name: '퓨즈', effect: `다음에 질 때 영혼을 ${FUSE_COST}만 잃는다.` },
};
