// 런에 나오는 판의 이름과 규칙. 판마다 숫자가 달라서 글을 그때그때 만든다. 문장은 문제집(levels.ts)과 맞춘다.
import type { BranchesParams } from '../../families/branches';
import type { BrusselsParams } from '../../families/brussels';
import type { ChocobarParams } from '../../families/chocobar';
import type { ChocoBreakParams } from '../../families/chocobreak';
import type { CarsParams } from '../../families/cars';
import type { ChompParams } from '../../families/chomp';
import type { DomineeringParams } from '../../families/domineering';
import type { FlipsParams } from '../../families/flips';
import type { HackenbushParams } from '../../families/hackenbush';
import type { HeapsParams } from '../../families/heaps';
import type { KeyholeParams } from '../../families/keyhole';
import type { PhotonsParams } from '../../families/photons';
import type { PinsParams } from '../../families/pins';
import type { PolygonParams } from '../../families/polygon';
import type { RobotsParams } from '../../families/robots';
import type { SpacingParams } from '../../families/spacing';
import type { StaircaseParams } from '../../families/staircase';
import type { TakeawayParams } from '../../families/takeaway';
import type { ToadsParams } from '../../families/toads';
import type { TwoPilesParams } from '../../families/twopiles';
import type { WelterParams } from '../../families/welter';
import type { Board } from '../../run/boards';
import { RUN_FAIL_COST, RUN_SOUL_MAX, RUN_WIN_REWARD } from '../../run/rules';
import { levelTexts, type LevelText } from './levels';
import { intro, type TalkLine } from './talks';

const native = ['', '한', '두', '세', '네', '다섯', '여섯'];
/** 첫 줄만 판에 맞추고 나머지는 시험 장의 글을 쓴다 */
const like = (id: string, first: string): LevelText => ({ name: levelTexts[id].name, rules: [first, ...levelTexts[id].rules.slice(1)] });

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
  // 여기부터 에너지 충돌까지는 임시 테마다. 그림을 정할 때 글도 함께 바꾼다
  staircase: ({ steps }: StaircaseParams) => ({
    name: '계단',
    rules: [
      `계단이 ${steps.length}단 있다. 1단부터 차례로 보석이 ${steps.join('개, ')}개 놓여 있다. 0단은 바닥이다.`,
      '선공부터 번갈아 한 계단을 골라, 보석을 1개 이상 원하는 만큼 바로 아래 계단으로 내린다.',
      '바닥에 닿은 보석은 더 움직이지 않는다.',
      '자기 차례에 내릴 보석이 없으면 패배한다.',
    ],
  }),
  cars: ({ length, cars }: CarsParams) => ({
    name: '간격',
    rules: [
      `한 줄로 된 ${length}칸 도로에 자동차 ${cars.length}대가 있다.`,
      '선공부터 번갈아 자동차 하나를 골라 왼쪽의 빈칸으로 원하는 만큼 옮긴다. 다른 자동차를 지나치거나 겹칠 수는 없다.',
      '자기 차례에 옮길 수 있는 자동차가 없으면 패배한다.',
    ],
  }),
  robots: ({ zones, robots }: RobotsParams) => ({
    name: '충돌',
    rules: [
      `0번부터 ${zones}번까지 구역이 있고, 로봇이 ${robots.length}대 있다. 0번은 폐기장이다.`,
      '선공부터 번갈아 로봇 하나를 골라 번호가 더 낮은 구역으로 원하는 만큼 옮긴다. 다른 로봇을 지나쳐도 된다.',
      '옮긴 구역에 이미 로봇이 있으면 둘 다 사라진다. 폐기장에 들어간 로봇도 사라진다.',
      '자기 차례에 옮길 로봇이 없으면 패배한다.',
    ],
  }),
  photons: ({ nodes, photons, overlap }: PhotonsParams) => (overlap ? like('trial-souls', `지점 ${nodes.length}개가 화살표로 이어진 길에 영혼이 ${photons.length}개 있다. 맨 오른쪽의 어두운 지점은 끝이다.`) : {
    name: '에너지 충돌',
    rules: [
      `지점 ${nodes.length}개가 화살표로 이어진 회로에 광자가 ${photons.length}개 있다. 맨 오른쪽의 어두운 지점은 출구다.`,
      '선공부터 번갈아 광자 하나를 골라 화살표 하나를 따라 옮긴다.',
      '옮긴 지점에 이미 광자가 있으면 둘 다 사라진다. 출구에 닿은 광자도 사라진다.',
      '자기 차례에 옮길 광자가 없으면 패배한다.',
    ],
  }),
  pins: ({ row }: PinsParams) => ({
    name: '콘',
    rules: [
      `콘 ${row.split('I').length - 1}개가 한 줄로 서 있다.${row.includes('.') ? ' 중간에 빈자리가 있다.' : ''}`,
      '선공부터 번갈아 콘 하나를 쓰러뜨리거나, 바로 옆에 붙어 선 콘 두 개를 한꺼번에 쓰러뜨린다. 콘을 누르면 하나, 두 콘 사이를 누르면 둘이 쓰러진다.',
      '빈자리나 쓰러진 콘을 사이에 둔 두 콘은 한꺼번에 쓰러뜨릴 수 없다.',
      '자기 차례에 쓰러뜨릴 콘이 없으면 패배한다.',
    ],
  }),
  heaps: ({ heaps, unequal }: HeapsParams) => like(unequal ? 'trial-grundy' : 'trial-lasker',
    heaps.length > 1 ? `크기가 ${heaps.join(', ')}인 덩어리 ${native[heaps.length]} 개가 있다.` : `크기가 ${heaps[0]}인 덩어리가 있다.`),
  welter: ({ length, pieces }: WelterParams) => like('trial-welter', `한 줄로 된 ${length}칸 판에 말이 ${native[pieces.length]} 개 있다.`),
  flips: ({ rule, rows, cols, on }: FlipsParams) => like(`trial-${rule}`,
    rows > 1 ? `가로 ${cols}칸, 세로 ${rows}칸의 판에 ${native[on.length]} 칸이 켜져 있다.` : `한 줄로 된 ${cols}칸 가운데 ${native[on.length]} 칸이 켜져 있다.`),
  branches: (_: BranchesParams) => levelTexts['trial-branches'],
  chocobar: ({ rows, cols }: ChocobarParams) => like('trial-chocobar', `가로 ${cols}칸, 세로 ${rows}칸의 초콜릿이 있다. 조각 하나에 표시가 있다.`),
  hackenbush: ({ nodes, edges, owners, misere }: HackenbushParams) => {
    // 땅을 한 점으로 보면, 나무는 뼈의 수가 땅 위 점의 수와 같고 고리가 있으면 더 많다
    const looped = edges.length > nodes.filter(([, y]) => y > 0).length;
    if (misere) return { name: '골절 4', rules: [
      `화분 한 개에 이어진 뼈가 꽂혀 있다. ${looped ? '고리처럼 이어진 곳도 있다. ' : ''}뼈마다 번호가 붙어 있다.`,
      levelTexts['hackenbush-1'].rules[1],
      '마지막 남은 뼈까지 모두 떨어뜨린 쪽이 패배한다.',
    ] };
    if (looped) return levelTexts['trial-loops'];
    const source = levelTexts[owners ? 'hackenbush-owned' : 'hackenbush-1'], places = nodes.filter(([, y]) => y === 0).length;
    return { name: source.name, rules: [source.rules[0].replace('세 개', `${places === 2 ? '두' : '세'} 개`), ...source.rules.slice(1)] };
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

/** 개발용: Q로 여는 난이도 매기기 창 */
export const rateUi = {
  title: ({ floor, place, game }: { floor: number; place: { set: number; room: number } | 'gate'; game: string }) =>
    `${floor}층 ${place === 'gate' ? '관문' : `세트 ${place.set}의 ${place.room}번째 판`}. ${game}`,
  noBoard: '런의 판에서 열면 난이도를 매길 수 있습니다.',
  scale: '난이도 매기기',
  easy: '지나치게 쉬움', fair: '적당함', hard: '지나치게 어려움',
  score: (n: number) => (n > 0 ? `+${n}` : String(n)),
  count: (n: number) => `기록 ${n}개`,
  saved: (score: number, n: number) => `${rateUi.score(score)} 기록함. 모두 ${n}개`,
  failed: '저장하지 못했습니다.',
  copy: 'JSON 복사', download: 'JSON 파일', close: '닫기',
  copied: (n: number) => `기록 ${n}개를 복사했습니다.`,
  copyFailed: '복사하지 못했습니다. JSON 파일로 받아 주세요.',
};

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
  quit: '포기',
  quitAsk: '이번 런을 포기할까요?',
  quitDo: '런 포기',
  deeper: '더 깊이 잠든다',
  shop: '상점',
  shopBoard: 'SHOP',
  shopSign: ['영업', '중'] as const,
  reroll: '새로고침',
  sold: '매진',
  price: (n: number) => (n ? `영혼 ${n}` : '공짜'),
  truthPrice: (n: number) => `진리 ${n}`,
  poor: '영혼 부족',
  slotsFull: '칸 없음',
  items: (n: number, max: number) => `물건 ${n} / ${max}`,
  sell: (n: number) => `되팔기 +${n}`,
  use: '사용',
  plant: '꽂기',
  goBack: '돌아가기',
  usesLeft: (n: number) => `${n}회 남음`,
  undosSpent: '이번 도전에서는 더 무를 수 없음',
  planted: (n: number) => (n ? `${n}수째에 꽂아 둠` : '처음 자리에 꽂아 둠'),
  armed: '다음 수에 응수를 먼저 봄',
  daredAlready: '이미 도전한 판',
  noSpare: '바꿀 판이 없습니다.',
  keepMove: '이대로 두시겠습니까?',
  chooseSide: '선후공 고르기',
  canWin: ['승리', '가능'] as const,
  cannotWin: ['승리', '불가'] as const,
  viewing: ['기보', '열람'] as const,
  backToGame: '도전으로 돌아가기',
  view: '보기',
  missed: (moves: string) => (moves ? `이길 길을 놓친 수: ${moves}` : '이길 길을 놓친 수 없음'),
  bottom: '아직은 여기가 바닥입니다.',
  lastSoul: '마지막 영혼은 연습에 낼 수 없습니다.',
};
