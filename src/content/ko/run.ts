// 런에 나오는 판의 이름과 규칙. 판마다 숫자가 달라서 글을 그때그때 만든다. 문장은 문제집(levels.ts)과 맞춘다.
import type { BrusselsParams } from '../../families/brussels';
import type { ChocoBreakParams } from '../../families/chocobreak';
import type { ChompParams } from '../../families/chomp';
import type { DomineeringParams } from '../../families/domineering';
import type { HackenbushParams } from '../../families/hackenbush';
import type { KeyholeParams } from '../../families/keyhole';
import type { PolygonParams } from '../../families/polygon';
import type { SpacingParams } from '../../families/spacing';
import type { TakeawayParams } from '../../families/takeaway';
import type { ToadsParams } from '../../families/toads';
import type { TwoPilesParams } from '../../families/twopiles';
import type { Board } from '../../run/boards';
import { RUN_FAIL_COST, RUN_SOUL_MAX, RUN_WIN_REWARD } from '../../run/rules';
import { levelTexts, type LevelText } from './levels';
import { intro, type TalkLine } from './talks';

/** 어느 게임이든 끝나는 조건은 "할 수 있는 행동이 없으면"으로 적는다 */
const writers: Record<string, (params: never) => LevelText> = {
  twopiles: ({ piles }: TwoPilesParams) => (piles.length === 3 ? {
    name: '세 무더기',
    rules: [
      `왼쪽에 돌 ${piles[0]}개, 가운데에 돌 ${piles[1]}개, 오른쪽에 돌 ${piles[2]}개가 있다.`,
      '자기 차례에 한 무더기를 골라 돌을 1개 이상 원하는 만큼 줍는다. 여러 무더기를 한꺼번에 건드릴 수는 없다.',
      '자기 차례에 주울 돌이 없으면 패배한다.',
    ],
  } : {
    name: '발치',
    rules: [
      piles[0] === piles[1] ? `해골의 위턱과 아래턱에 이빨이 ${piles[0]}개씩 있다.` : `해골의 위턱에 이빨 ${piles[0]}개, 아래턱에 이빨 ${piles[1]}개가 있다.`,
      '자기 차례에 한쪽 턱을 골라 이빨을 1개 이상 원하는 만큼 뽑는다. 두 턱에서 한꺼번에 뽑을 수는 없다.',
      '자기 차례에 뽑을 이빨이 없으면 패배한다.',
    ],
  }),
  takeaway: ({ n, maxTake, misere }: TakeawayParams) => {
    const finger = n === 12, most = maxTake.toLocaleString('ko-KR'), result = misere ? '승리한다' : '패배한다';
    return finger ? {
      name: misere ? '절단 2' : '절단',
      rules: [
        '손가락이 6개씩 달린 손이 두 개 있다. 손가락은 모두 12개다.',
        `선공과 후공이 번갈아 손가락을 1개에서 ${most}개까지 자른다.`,
        `자기 차례에 자를 손가락이 없으면 ${result}.`,
      ],
    } : {
      name: n > 256 ? '아주 많은 돌 줍기' : misere ? '돌 줍기 2' : '돌 줍기',
      rules: [
        `돌 ${n.toLocaleString('ko-KR')}개가 있다.`,
        `선공과 후공이 번갈아 1개에서 ${most}개까지 줍는다. 남은 돌보다 많이 주울 수는 없다.`,
        `자기 차례에 주울 돌이 없으면 ${result}.`,
      ],
    };
  },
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
  chocobreak: ({ rows, cols }: ChocoBreakParams) => ({
    name: '해체',
    rules: [
      `가로 ${cols}칸, 세로 ${rows}칸의 초콜릿이 있다.`,
      '선공부터 번갈아 조각 하나를 골라, 홈을 따라 끝에서 끝까지 곧게 쪼개 두 조각으로 나눈다.',
      '자기 차례에 더 쪼갤 조각이 없으면 패배한다.',
    ],
  }),
  polygon: ({ n }: PolygonParams) => ({
    name: '다각형 자르기',
    rules: [
      `꼭짓점이 ${n}개인 정다각형이 있다. 꼭짓점에는 1부터 ${n}까지 번호가 붙어 있다.`,
      '선공부터 번갈아, 이웃하지 않은 꼭짓점 두 개를 곧은 선(대각선)으로 잇는다. 꼭짓점을 눌러 끌어서 다른 꼭짓점에 놓거나, 두 꼭짓점을 차례로 누르면 된다.',
      '이미 그은 선과 엇갈리면 안 된다. 꼭짓점에서 만나는 것은 괜찮다.',
      '자기 차례에 그을 수 있는 선이 없으면 패배한다.',
    ],
  }),
  brussels: ({ crosses }: BrusselsParams) => ({
    name: '브뤼셀 새싹',
    rules: [
      `판에 십자(+)가 ${crosses}개 있다. 십자마다 끝이 비어 있는 팔이 4개 있다.`,
      ...levelTexts['brussels-2'].rules.slice(1, -1),
      '자기 차례에 이을 수 있는 팔이 없으면 패배한다.',
    ],
  }),
  // 두 사람이 정자 하나를 함께 옮기므로 끝나는 조건은 문제집과 같게 둔다
  keyhole: ({ rows, omni }: KeyholeParams) => (omni ? levelTexts['keyhole-omni-4x4'] : {
    name: '수정',
    rules: [
      `${rows}×${rows} 판의 왼쪽 아래에 정자 하나, 오른쪽 위에 난자 하나가 있다. 두 사람이 같은 정자를 움직인다.`,
      ...levelTexts['keyhole-5x5'].rules.slice(1),
    ],
  }),
  chomp: ({ rows, cols }: ChompParams) => ({
    name: '중독',
    rules: [
      `가로 ${cols}칸, 세로 ${rows}칸의 초콜릿이 있다. 왼쪽 아래 조각에는 독이 들어 있다.`,
      ...levelTexts['chomp-4x6'].rules.slice(1),
    ],
  }),
  toads: ({ board }: ToadsParams) => {
    const frogs = board.split('T').length - 1, toads = board.split('F').length - 1, word = ['', '한', '두', '세', '네'];
    return {
      name: '도약',
      rules: [
        `한 줄로 된 ${board.length}칸 판의 왼쪽 끝에 선공의 개구리(검은 말) ${word[frogs]} 마리, 오른쪽 끝에 후공의 두꺼비(흰 말) ${word[toads]} 마리가 있다.`,
        ...levelTexts['toads-3-3'].rules.slice(1),
      ],
    };
  },
  hackenbush: ({ nodes, owners }: HackenbushParams) => {
    const source = levelTexts[owners ? 'hackenbush-owned' : 'hackenbush-1'], places = nodes.filter(([, y]) => y === 0).length;
    return { name: source.name, rules: [source.rules[0].replace('세 군데', `${places === 2 ? '두' : '세'} 군데`), ...source.rules.slice(1)] };
  },
};

export const boardText = (b: Board): LevelText => writers[b.family](b.params as never);

/** 규칙 카드를 처음 한 번 띄울지 정하는 이름. 한 번에 가져갈 수 있는 개수가 다르면 다시 띄운다 */
export const rulesKey = (b: Board): string =>
  boardText(b).name + (b.family === 'takeaway' ? `:${(b.params as TakeawayParams).maxTake}` : '');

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
