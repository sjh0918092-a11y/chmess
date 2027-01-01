// 유물의 이름과 효과. 한 문장으로 설명되지 않으면 유물을 뺀다.
import { relicOf, relics, type RelicId } from '../../run/relics';
import { CAPACITOR_SOUL, CIRCUIT_USES, DOUBLE_SPRING, FUSE_COST, RED_BULB_SOUL, RESISTOR_CUT, REVERSE_COST, SPARE_USES, SPRING_UNDOS, TALLY_MAX, TANK_SOUL } from '../../run/rules';

export const relicTexts: Record<RelicId, { name: string; effect: string }> = {
  idleGear: { name: '공회전 톱니', effect: '게임마다 첫 연습 무료' },
  looseScrew: { name: 'M6 볼트', effect: '연습에서 승리시 같은 게임의 다음 연습 무료' },
  safetyPin: { name: '안전핀', effect: '게임마다 1회, 연습 없이 도전해 패배시 영혼 감소량 0' },
  resistor: { name: '저항', effect: `패배시 영혼 감소량 -${RESISTOR_CUT} (최소\u00a01)` },
  redBulb: { name: '빨간 전구', effect: `영혼 ${RED_BULB_SOUL} 이하에서 도전 승리시 영혼 획득량 2배` },
  spareTank: { name: '보조 탱크', effect: `영혼 최대치 +${TANK_SOUL}` },
  funnel: { name: '깔때기', effect: '넘친 영혼을 모아 유물 값으로 사용' },
  idleLever: { name: '헛도는 레버', effect: '층마다 첫 새로고침 무료' },
  slipPrinter: { name: '전표 발행기', effect: '새로고침시 연습 1회 무료' },
  coinReturn: { name: '동전 반환구', effect: '도전마다 1회, 동전을 써도 사라지지 않음' },
  punchCard: { name: '천공 카드', effect: '연습에서 승리한 게임에 도전시 무르기 1회' },
  clutch: { name: '클러치', effect: '연습마다 1회, 수를 두지 않고 차례를 넘김' },
  capacitor: { name: '축전지', effect: `연습에서 승리한 게임은 도전 승리시 영혼 획득량 +${CAPACITOR_SOUL}` },
  tally: { name: '계수기', effect: `연습 없이 도전 승리시 무르기 1회 저장 (최대 ${TALLY_MAX})` },
  magnifier: { name: '돋보기', effect: '도전 패배시 이길 길을 놓친 수를 표시' },
  blueprint: { name: '설계도', effect: '도전 중 저장한 기보를 열람' },
  bookmark: { name: '책갈피', effect: '도전마다 1회, 꽂아 둔 자리로 돌아감' },
  mockCircuit: { name: '모의 회로', effect: `층마다 ${CIRCUIT_USES}회, 연구에서 기계가 대신 둠` },
  coin: { name: '동전', effect: '도전 중 차례를 넘김' },
  crank: { name: '크랭크', effect: '첫 수를 둔 다음 선후공을 골라 도전' },
  mainspring: { name: '태엽', effect: `층마다 무르기 ${SPRING_UNDOS}회` },
  doubleSpring: { name: '겹태엽', effect: `태엽, 계수기 최대치, 도전당 무르기 한도 +${DOUBLE_SPRING}` },
  reverseGear: { name: '역회전 톱니', effect: `도전마다 1회, 다른 무르기가 없을 때 영혼 ${REVERSE_COST}로 무르기` },
  longSpring: { name: '긴 태엽', effect: '무르기 1회로 기보에서 보고 있는 수까지 돌아감' },
  pilotLamp: { name: '표시등', effect: '무른 자리에서 이길 수 있는지 표시' },
  forecast: { name: '예고등', effect: '도전마다 1회, 기계의 응수를 보고 수를 확정' },
  spareParts: { name: '교체 부품', effect: `층마다 ${SPARE_USES}회, 도전 전인 게임을 다른 게임으로 교체` },
  springBit: { name: '태엽 조각', effect: '무르기 1회' },
  threadMark: { name: '실 책갈피', effect: '도전 중 꽂아 둔 자리로 돌아감' },
  circuitBit: { name: '회로 조각', effect: '연구에서 기계가 대신 둠' },
  signalBit: { name: '신호 조각', effect: '도전 중 기계의 응수를 보고 수를 확정' },
  flickerBulb: { name: '깜박이 전구', effect: '도전 중 이길 수 있는 자리인지 표시' },
  practiceSlip: { name: '연습 전표', effect: `연습 ${relics.practiceSlip.uses}회 무료` },
  fuse: { name: '퓨즈', effect: `다음 패배시 영혼 감소량 ${FUSE_COST}` },
};

/** 화면에 적는 효과. 쓰면 없어지는 것은 첫 줄에 밝힌다 */
export const effectText = (id: RelicId) => (relicOf(id).uses ? '<소모품>\n' : '') + relicTexts[id].effect;
