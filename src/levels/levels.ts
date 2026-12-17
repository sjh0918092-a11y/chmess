// 레벨 데이터: 계열 ID + 파라미터 + 시작 상태.
// 정답은 여기에 적지 않는다. 실행할 때 솔버가 계산한다.
// 이름·규칙·튜토리얼 같은 문구는 content/<언어>/levels.ts 에 있다.
import type { NmokParams } from '../families/nmok';
import type { StoneThrowParams } from '../families/stonethrow';
import type { TakeawayParams } from '../families/takeaway';
import type { TwoPilesParams } from '../families/twopiles';
import type { SpacingParams } from '../families/spacing';
import type { KeyholeParams } from '../families/keyhole';
import type { ChompParams } from '../families/chomp';
import type { ChocoBreakParams } from '../families/chocobreak';
import type { BrusselsParams } from '../families/brussels';
import type { PolygonParams } from '../families/polygon';
import type { DomineeringParams } from '../families/domineering';
import type { HackenbushParams } from '../families/hackenbush';


export interface LevelDef {
  id: string;
  number: number;
  chapter: string;
  family: string;
  params: unknown;
  /** 이 레벨에 상시 표시할 보조 계산기. */
  calculator?: boolean;
  /** 장 안의 앞 레벨 대신 이 레벨을 깨면 열린다. 다른 입문 문제와 독립적으로 여는 관문에 쓴다. */
  unlockAfter?: string;
  /** 나중에 다른 자리에 넣을 레벨. 목차·진행에서 빠지고, 솔버 검사에만 남는다. */
  hidden?: boolean;
}

export interface ChapterDef {
  id: string;
  unlockAfter?: string;
}

export const chapters: ChapterDef[] = [
  { id: 'intro' },
  { id: 'symmetry', unlockAfter: 'two-piles-gate' },
  { id: 'np', unlockAfter: 'take-12' },
  { id: 'invariant', unlockAfter: 'chocobreak-4x6' },
];

const tactic: NmokParams = { rows: 3, cols: 3, k: 3, capture: true, captureDiagonal: true };

/** 숨긴 레벨까지 포함한 전체 목록. 솔버 검사용이다. */
export const allLevels: LevelDef[] = [
  // 첫 문제. 후공이 따라 두기로 이기며, 깨면 대칭 장이 열린다.
  { id: 'two-piles-gate', number: 1, chapter: 'intro', family: 'twopiles', params: { piles: [3, 3] } satisfies TwoPilesParams },
  { id: 'take-12', number: 2, chapter: 'intro', family: 'takeaway', params: { n: 12, maxTake: 3 } satisfies TakeawayParams },
  // 깨면 불변량 장이 열린다.
  { id: 'chocobreak-4x6', number: 14, chapter: 'intro', family: 'chocobreak', params: { rows: 4, cols: 6 } satisfies ChocoBreakParams },
  // 새 장의 관문 후보. 장은 아직 없다.
  { id: 'domineering-4x4', number: 18, chapter: 'intro', family: 'domineering', params: { rows: 4, cols: 4 } satisfies DomineeringParams },
  { id: 'hackenbush-1', number: 19, chapter: 'intro', family: 'hackenbush', params: {
    nodes: [[1, 0], [1, 1], [0.3, 2], [1.7, 2], [4, 0], [4, 1], [4, 2], [3.3, 3], [4.7, 3], [4.7, 4], [7, 0], [7, 1], [7, 2]],
    edges: [[0, 1], [1, 2], [1, 3], [4, 5], [5, 6], [6, 7], [6, 8], [8, 9], [10, 11], [11, 12]],
  } satisfies HackenbushParams },
  // 처음엔 30×30이었으나 클릭이 너무 많아 15×15로 줄였다. 진행 기록을 잇기 위해 ID는 그대로 둔다.
  // 범용 솔버 대신 남은 쪼개기 횟수의 홀짝으로 계산한다(solver/chocobreak.ts).
  { id: 'chocobreak-30x30', number: 15, chapter: 'invariant', family: 'chocobreak', params: { rows: 15, cols: 15 } satisfies ChocoBreakParams },
  // 초콜릿과 같은 수 세기를 도형으로 옮긴 다리. 브뤼셀 새싹 앞에 둔다. 남은 대각선 수의 홀짝으로 계산한다(solver/polygon.ts).
  { id: 'polygon-20', number: 17, chapter: 'invariant', family: 'polygon', params: { n: 20 } satisfies PolygonParams },
  // 선을 직접 그리는 계열. 국면을 열거하지 않고 전용 계산을 쓴다(solver/brussels.ts).
  { id: 'brussels-2', number: 16, chapter: 'invariant', family: 'brussels', params: { crosses: 2 } satisfies BrusselsParams },
  // 중반 장에 넣을 예정이라 숨겨 둔다. ID·문구·진행 기록은 그대로 유지한다.
  { id: 'stone-throw', number: 3, chapter: 'intro', family: 'stonethrow', params: { ground: 30, take: 3, hp: 10 } satisfies StoneThrowParams, hidden: true },
  // 무승부가 나는 게임이라 규칙을 정할 때까지 숨긴다.
  { id: 'tic-tactic-toe', number: 4, chapter: 'intro', family: 'nmok', params: tactic, hidden: true },
  { id: 'two-piles-unequal', number: 6, chapter: 'symmetry', family: 'twopiles', params: { piles: [3, 5] } satisfies TwoPilesParams },
  // 기존 진행 기록과 주소를 유지하기 위해 판 크기를 바꾸어도 ID는 그대로 둔다.
  { id: 'spacing-4x4', number: 7, chapter: 'symmetry', family: 'spacing', params: { rows: 4, cols: 6 } satisfies SpacingParams },
  // 4×5 판은 가운데 열의 점대칭 짝 칸이 맞닿아 후공의 따라 두기가 깨지지만, 그래도 후공 필승이다.
  { id: 'spacing-3x3', number: 8, chapter: 'symmetry', family: 'spacing', params: { rows: 4, cols: 5 } satisfies SpacingParams },
  // 기존 ID를 유지해 이동 전의 진행 기록과 주소를 이어받는다.
  { id: 'take-12-misere', number: 9, chapter: 'np', family: 'takeaway', params: { n: 12, maxTake: 3, misere: true } satisfies TakeawayParams },
  { id: 'take-30000', number: 10, chapter: 'np', family: 'takeaway', params: { n: 30000, maxTake: 5000 } satisfies TakeawayParams, calculator: true },
  { id: 'keyhole-5x5', number: 11, chapter: 'np', family: 'keyhole', params: { rows: 5, cols: 5 } satisfies KeyholeParams },
  // 지나온 칸을 국면에 담아야 해서 5×5는 상태 수 한도를 넘는다. 4×4로 둔다.
  { id: 'keyhole-omni-4x4', number: 12, chapter: 'np', family: 'keyhole', params: { rows: 4, cols: 4, omni: true } satisfies KeyholeParams },
  // 처음엔 입문의 4×6이었으나 원리로 설명되지 않는 P 국면이 많아 3×4로 줄여 옮겼다. 진행 기록을 잇기 위해 ID는 그대로 둔다.
  { id: 'chomp-4x6', number: 13, chapter: 'np', family: 'chomp', params: { rows: 3, cols: 4 } satisfies ChompParams },
];

/** 플레이어에게 보이는 레벨 */
export const levels: LevelDef[] = allLevels.filter((l) => !l.hidden);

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
