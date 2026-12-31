// 유물의 이름과 효과. 한 문장으로 설명되지 않으면 유물을 뺀다.
import { relicOf, relics, type RelicId } from '../../run/relics';
import { FUSE_COST, RED_BULB_SOUL, RESISTOR_CUT, TANK_SOUL } from '../../run/rules';

export const relicTexts: Record<RelicId, { name: string; effect: string }> = {
  idleGear: { name: '공회전 톱니', effect: '게임마다 첫 연습 무료' },
  looseScrew: { name: '헐거운 나사', effect: '연습에서 승리시 같은 게임의 다음 연습 무료' },
  safetyPin: { name: '안전핀', effect: '게임마다 1회, 연습 없이 도전해 패배시 영혼 감소량 0' },
  resistor: { name: '저항', effect: `패배시 영혼 감소량 -${RESISTOR_CUT} (최소\u00a01)` },
  redBulb: { name: '빨간 전구', effect: `영혼 ${RED_BULB_SOUL} 이하에서 도전 승리시 영혼 획득량 2배` },
  spareTank: { name: '보조 탱크', effect: `영혼 최대치 +${TANK_SOUL}` },
  funnel: { name: '깔때기', effect: '넘친 영혼을 모아 유물 값으로 사용' },
  idleLever: { name: '헛도는 레버', effect: '층마다 첫 새로고침 무료' },
  coinReturn: { name: '동전 반환구', effect: '새로고침시 연습 1회 무료' },
  practiceSlip: { name: '연습 전표', effect: `연습 ${relics.practiceSlip.uses}회 무료` },
  fuse: { name: '퓨즈', effect: `다음 패배시 영혼 감소량 ${FUSE_COST}` },
};

/** 화면에 적는 효과. 쓰면 없어지는 것은 첫 줄에 밝힌다 */
export const effectText = (id: RelicId) => (relicOf(id).uses ? '<소모품>\n' : '') + relicTexts[id].effect;
