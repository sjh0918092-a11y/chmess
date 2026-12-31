// 런에 나오는 판의 이름과 규칙. 판마다 숫자가 달라서 글을 그때그때 만든다. 문장은 문제집(levels.ts)과 맞춘다.
import type { DomineeringParams } from '../../families/domineering';
import type { SpacingParams } from '../../families/spacing';
import type { TwoPilesParams } from '../../families/twopiles';
import type { Board } from '../../run/boards';
import { RUN_FAIL_COST, RUN_SOUL_MAX, RUN_WIN_REWARD } from '../../run/rules';
import { levelTexts, type LevelText } from './levels';
import { intro, type TalkLine } from './talks';

const writers: Record<string, (params: never) => LevelText> = {
  twopiles: ({ piles: [upper, lower] }: TwoPilesParams) => ({
    name: '발치',
    rules: [
      upper === lower ? `해골의 위턱과 아래턱에 이빨이 ${upper}개씩 있다.` : `해골의 위턱에 이빨 ${upper}개, 아래턱에 이빨 ${lower}개가 있다.`,
      '자기 차례에 한쪽 턱을 골라 이빨을 1개 이상 원하는 만큼 뽑는다. 두 턱에서 한꺼번에 뽑을 수는 없다.',
      '마지막 이빨을 뽑는 쪽이 승리한다.',
    ],
  }),
  spacing: ({ rows, cols }: SpacingParams) => ({
    name: '개안',
    rules: [
      `가로 ${cols}칸, 세로 ${rows}칸의 판에 선공과 후공이 번갈아 빈칸 하나를 골라 눈을 뜨게 한다.`,
      '이미 뜬 눈과 가로·세로로 맞닿는 칸에서는 눈을 뜨게 할 수 없다. 대각선으로 맞닿는 것은 괜찮다.',
      '자기 차례에 눈을 뜨게 할 수 있는 칸이 없으면 패배한다.',
    ],
  }),
  domineering: ({ rows, cols }: DomineeringParams) => ({
    name: '매장',
    rules: [
      `가로 ${cols}칸, 세로 ${rows}칸의 묘지가 있다.`,
      '선공부터 번갈아 관 하나를 이웃한 빈칸 두 개에 묻는다. 선공은 가로로만, 후공은 세로로만 묻는다.',
      '자기 차례에 묻을 자리가 없으면 패배한다.',
    ],
  }),
};

export const boardText = (b: Board): LevelText => (b.level ? levelTexts[b.level] : writers[b.family](b.params as never));

/** 첫 런에서 한 번 나오는 안내. 문제집의 안내에서 영혼 값이 적힌 마지막 줄만 런의 것으로 바꾼다 */
export const runIntro: TalkLine[] = [
  ...intro.slice(0, -1),
  { text: `이기면 영혼 ${RUN_WIN_REWARD}를 돌려받고, 지면 ${RUN_FAIL_COST}을 빼앗긴다. 영혼은 ${RUN_SOUL_MAX}을 넘지 않는다.` },
  { text: '영혼이 다하면 처음부터 다시 내려와야 한다. 그때는 판도 바뀌어 있다.', target: 'soul' },
];

export const runUi = {
  floor: (n: number) => `${n}층`,
  set: (n: number) => `세트 ${n}`,
  gate: '관문',
  gateLocked: '세트 하나를 끝내면 열린다.',
  gateOpened: '관문이 열렸다.',
  reward: (n: number) => `영혼 +${n}`,
  won: '승리',
  locked: '잠김',
  toFloor: '층으로',
  deeper: '더 깊이 잠든다',
  bottom: '아직은 여기가 바닥입니다.',
  lastSoul: '마지막 영혼은 연습에 낼 수 없습니다.',
};
