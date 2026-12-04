// 레벨 데이터: 계열 ID + 파라미터 + 시작 상태.
// 정답은 여기에 적지 않는다. 실행할 때 솔버가 계산한다.
// 이름·규칙·튜토리얼 같은 문구는 content/<언어>/levels.ts 에 있다.
import type { NmokParams } from '../families/nmok';
import type { StoneThrowParams } from '../families/stonethrow';
import type { TakeawayParams } from '../families/takeaway';
import type { TwoPilesParams } from '../families/twopiles';
import type { SpacingParams } from '../families/spacing';
import type { KeyholeParams } from '../families/keyhole';

export type Phase = 'rules' | 'research' | 'spar' | 'answer' | 'proof';

export interface LevelDef {
  id: string;
  number: number;
  chapter: string;
  family: string;
  params: unknown;
  /** 이 레벨에 상시 표시할 보조 계산기. */
  calculator?: boolean;
  /** 지정 레벨을 깨면 다른 입문 문제와 독립적으로 열리는 관문. */
  unlockAfter?: string;
}

export interface ChapterDef {
  id: string;
  unlockAfter?: string;
}

export const chapters: ChapterDef[] = [
  { id: 'intro' },
  { id: 'symmetry', unlockAfter: 'two-piles-gate' },
  { id: 'np', unlockAfter: 'take-12' },
];

const ttt: NmokParams = { rows: 3, cols: 3, k: 3 };
const tactic: NmokParams = { rows: 3, cols: 3, k: 3, capture: true, captureDiagonal: true };

export const levels: LevelDef[] = [
  { id: 'tictactoe', number: 1, chapter: 'intro', family: 'nmok', params: ttt },
  { id: 'take-12', number: 2, chapter: 'intro', family: 'takeaway', params: { n: 12, maxTake: 3 } satisfies TakeawayParams },
  { id: 'stone-throw', number: 3, chapter: 'intro', family: 'stonethrow', params: { ground: 30, take: 3, hp: 10 } satisfies StoneThrowParams },
  { id: 'tic-tactic-toe', number: 4, chapter: 'intro', family: 'nmok', params: tactic },
  { id: 'two-piles-gate', number: 5, chapter: 'intro', family: 'twopiles', params: { piles: [3, 3] } satisfies TwoPilesParams, unlockAfter: 'tictactoe' },
  { id: 'two-piles-unequal', number: 6, chapter: 'symmetry', family: 'twopiles', params: { piles: [3, 5] } satisfies TwoPilesParams },
  // 기존 진행 기록과 주소를 유지하기 위해 판 크기를 바꾸어도 ID는 그대로 둔다.
  { id: 'spacing-4x4', number: 7, chapter: 'symmetry', family: 'spacing', params: { rows: 4, cols: 6 } satisfies SpacingParams },
  // 대칭 장: 따라 두기가 언제 성립하는지를 묻는다.
  // 후공이 따라 두기(4×6) → 선공이 중앙을 차지하고 따라 두기(3×5) → 짝이 없는 가운데 열을 먼저 막고 좌우로 따라 두기(2×5)
  // → 따라 두기가 깨지는데도 후공 필승(4×5).
  // spacing-3x3은 이전 2-3 자리의 진행 기록과 주소를 이어받는다.
  { id: 'spacing-3x3', number: 8, chapter: 'symmetry', family: 'spacing', params: { rows: 3, cols: 5 } satisfies SpacingParams },
  { id: 'spacing-2x5', number: 9, chapter: 'symmetry', family: 'spacing', params: { rows: 2, cols: 5 } satisfies SpacingParams },
  { id: 'spacing-4x5', number: 10, chapter: 'symmetry', family: 'spacing', params: { rows: 4, cols: 5 } satisfies SpacingParams },
  // 기존 ID를 유지해 이동 전의 진행 기록과 주소를 이어받는다.
  { id: 'take-12-misere', number: 11, chapter: 'np', family: 'takeaway', params: { n: 12, maxTake: 3, misere: true } satisfies TakeawayParams },
  { id: 'take-30000', number: 12, chapter: 'np', family: 'takeaway', params: { n: 30000, maxTake: 5000 } satisfies TakeawayParams, calculator: true },
  { id: 'keyhole-5x5', number: 13, chapter: 'np', family: 'keyhole', params: { rows: 5, cols: 5 } satisfies KeyholeParams },
];

export const levelById = (id: string) => levels.find((l) => l.id === id);
export const chapterLevels = (id: string) => levels.filter((l) => l.chapter === id);
export function nextLevel(id: string): LevelDef | undefined {
  const current = levelById(id);
  if (!current) return undefined;
  const list = chapterLevels(current.chapter);
  return list[list.indexOf(current) + 1];
}
export function levelCode(lv: LevelDef): string {
  return `${chapters.findIndex((ch) => ch.id === lv.chapter) + 1}-${chapterLevels(lv.chapter).indexOf(lv) + 1}`;
}
