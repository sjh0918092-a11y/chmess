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
import type { ToadsParams } from '../families/toads';
import type { FoxParams } from '../families/foxhounds';
import type { BranchesParams } from '../families/branches';
import type { ChocobarParams } from '../families/chocobar';
import type { FlipsParams } from '../families/flips';
import type { HeapsParams } from '../families/heaps';
import type { PhotonsParams } from '../families/photons';
import type { WelterParams } from '../families/welter';


export interface LevelDef {
  id: string;
  number: number;
  chapter: string;
  family: string;
  params: unknown;
  /** 이 레벨에 상시 표시할 보조 계산기. */
  calculator?: boolean;
  /** 수가 아주 많은 레벨. 도전에서도 라플라스가 뜸 들이지 않고 둔다. */
  quickReply?: boolean;
  /** 나중에 다른 자리에 넣을 레벨. 목차·진행에서 빠지고, 솔버 검사에만 남는다. */
  hidden?: boolean;
}

export interface ChapterDef {
  id: string;
  /** 이 장이 열리는 진리(처음의 하나 + 처음 깬 레벨 수). 없으면 처음부터 열려 있다. */
  truth?: number;
  /** 런에 넣을지 풀어 보고 정할 게임을 모은 장. 모든 레벨이 처음부터 열려 있고, 진리와 영혼에 영향을 주지 않는다 */
  trial?: boolean;
}

// 입문을 모두 깨면(진리 4) 대칭·N/P 국면·불변량이 한꺼번에 열린다.
// 다음 묶음은 그때까지 얻을 수 있는 최대치(15)보다 낮게 두어, 몇 문제를 못 풀어도 넘어갈 수 있게 한다.
export const chapters: ChapterDef[] = [
  { id: 'intro' },
  { id: 'symmetry', truth: 4 },
  { id: 'np', truth: 4 },
  { id: 'invariant', truth: 4 },
  { id: 'sum', truth: 13 },
  { id: 'asymmetry', truth: 16 },
  { id: 'trial', trial: true },
];

const tactic: NmokParams = { rows: 3, cols: 3, k: 3, capture: true, captureDiagonal: true };

/** 숨긴 레벨까지 포함한 전체 목록. 솔버 검사용이다. 이어하기가 앞에서부터 찾으므로 장 순서대로 적는다. */
export const allLevels: LevelDef[] = [
  // ---------- 1장 입문 ----------
  // 첫 문제. 후공이 따라 두기로 이긴다.
  { id: 'two-piles-gate', number: 1, chapter: 'intro', family: 'twopiles', params: { piles: [3, 3] } satisfies TwoPilesParams },
  { id: 'take-12', number: 2, chapter: 'intro', family: 'takeaway', params: { n: 12, maxTake: 3 } satisfies TakeawayParams },
  { id: 'domineering-4x4', number: 18, chapter: 'intro', family: 'domineering', params: { rows: 4, cols: 4 } satisfies DomineeringParams },

  // ---------- 2장 대칭 ----------
  { id: 'two-piles-unequal', number: 6, chapter: 'symmetry', family: 'twopiles', params: { piles: [3, 5] } satisfies TwoPilesParams },
  // 기존 진행 기록과 주소를 유지하기 위해 판 크기를 바꾸어도 ID는 그대로 둔다.
  { id: 'spacing-4x4', number: 7, chapter: 'symmetry', family: 'spacing', params: { rows: 4, cols: 6 } satisfies SpacingParams },
  // 4×5 판은 가운데 열의 점대칭 짝 칸이 맞닿아 후공의 따라 두기가 깨지지만, 그래도 후공 필승이다.
  { id: 'spacing-3x3', number: 8, chapter: 'symmetry', family: 'spacing', params: { rows: 4, cols: 5 } satisfies SpacingParams },

  // ---------- 3장 N/P 국면 ----------
  // 기존 ID를 유지해 이동 전의 진행 기록과 주소를 이어받는다.
  { id: 'take-12-misere', number: 9, chapter: 'np', family: 'takeaway', params: { n: 12, maxTake: 3, misere: true } satisfies TakeawayParams },
  { id: 'take-30000', number: 10, chapter: 'np', family: 'takeaway', params: { n: 30000, maxTake: 5000 } satisfies TakeawayParams, calculator: true },
  { id: 'keyhole-5x5', number: 11, chapter: 'np', family: 'keyhole', params: { rows: 5, cols: 5 } satisfies KeyholeParams },
  // 지나온 칸을 국면에 담아야 해서 5×5는 상태 수 한도를 넘는다. 4×4로 둔다.
  { id: 'keyhole-omni-4x4', number: 12, chapter: 'np', family: 'keyhole', params: { rows: 4, cols: 4, omni: true } satisfies KeyholeParams },
  // 처음엔 입문의 4×6이었으나 원리로 설명되지 않는 P 국면이 많아 3×4로 줄여 옮겼다. 진행 기록을 잇기 위해 ID는 그대로 둔다.
  { id: 'chomp-4x6', number: 13, chapter: 'np', family: 'chomp', params: { rows: 3, cols: 4 } satisfies ChompParams },

  // ---------- 4장 불변량 ----------
  // 이기는 쪽은 어떻게 둬도 이기는 게임들. 입문에 두면 아무렇게나 둬도 된다고 배우므로 여기에 모은다.
  { id: 'chocobreak-4x6', number: 14, chapter: 'invariant', family: 'chocobreak', params: { rows: 4, cols: 6 } satisfies ChocoBreakParams },
  // 처음엔 30×30이었으나 클릭이 너무 많아 15×15로 줄였다. 진행 기록을 잇기 위해 ID는 그대로 둔다.
  // 범용 솔버 대신 남은 쪼개기 횟수의 홀짝으로 계산한다(solver/chocobreak.ts).
  { id: 'chocobreak-30x30', number: 15, chapter: 'invariant', family: 'chocobreak', params: { rows: 15, cols: 15 } satisfies ChocoBreakParams, quickReply: true },
  // 초콜릿과 같은 수 세기를 도형으로 옮긴 다리. 브뤼셀 새싹 앞에 둔다. 남은 대각선 수의 홀짝으로 계산한다(solver/polygon.ts).
  { id: 'polygon-20', number: 17, chapter: 'invariant', family: 'polygon', params: { n: 20 } satisfies PolygonParams },
  // 선을 직접 그리는 계열. 국면을 열거하지 않고 전용 계산을 쓴다(solver/brussels.ts).
  { id: 'brussels-2', number: 16, chapter: 'invariant', family: 'brussels', params: { crosses: 2 } satisfies BrusselsParams },

  // ---------- 5장 합 ----------
  { id: 'three-piles-123', number: 20, chapter: 'sum', family: 'twopiles', params: { piles: [1, 2, 3] } satisfies TwoPilesParams },
  { id: 'three-piles-345', number: 21, chapter: 'sum', family: 'twopiles', params: { piles: [3, 4, 5] } satisfies TwoPilesParams },
  // 갈라진 뼈 세 줄기. 무더기로 치면 1·5·2와 같다.
  { id: 'hackenbush-1', number: 19, chapter: 'sum', family: 'hackenbush', params: {
    nodes: [[1, 0], [1, 1], [0.3, 2], [1.7, 2], [4, 0], [4, 1], [4, 2], [3.3, 3], [4.7, 3], [4.7, 4], [7, 0], [7, 1], [7, 2]],
    edges: [[0, 1], [1, 2], [1, 3], [4, 5], [5, 6], [6, 7], [6, 8], [8, 9], [10, 11], [11, 12]],
  } satisfies HackenbushParams },

  // ---------- 6장 비대칭 ----------
  // 양쪽이 둘 수 있는 수가 다른 게임들. 남은 수를 세고(도미노) → 상대가 수를 낭비하게 하고(개구리와 두꺼비) → 상대 수를 직접 깎는다(두 색 나무).
  { id: 'domineering-4x5', number: 22, chapter: 'asymmetry', family: 'domineering', params: { rows: 4, cols: 5 } satisfies DomineeringParams },
  { id: 'toads-3-3', number: 25, chapter: 'asymmetry', family: 'toads', params: { board: 'TTT...FFF' } satisfies ToadsParams },
  // 합 장의 골절과 같은 모양에 주인만 붙였다.
  { id: 'hackenbush-owned', number: 26, chapter: 'asymmetry', family: 'hackenbush', params: {
    nodes: [[1, 0], [1, 1], [0.3, 2], [1.7, 2], [4, 0], [4, 1], [4, 2], [3.3, 3], [4.7, 3], [4.7, 4], [7, 0], [7, 1], [7, 2]],
    edges: [[0, 1], [1, 2], [1, 3], [4, 5], [5, 6], [6, 7], [6, 8], [8, 9], [10, 11], [11, 12]],
    owners: [1, 1, 0, 0, 0, 1, 0, 1, 1, 0],
  } satisfies HackenbushParams },

  // ---------- 7장 시험 ----------
  // 화면은 임시다(views/trialView.ts). 같은 게임이 런에도 있다(run/boards.ts). 뺄 게임을 정하면 함께 지운다.
  { id: 'trial-lasker', number: 28, chapter: 'trial', family: 'heaps', params: { heaps: [2, 5, 7] } satisfies HeapsParams },
  { id: 'trial-welter', number: 29, chapter: 'trial', family: 'welter', params: { length: 10, pieces: [1, 4, 6, 9] } satisfies WelterParams },
  { id: 'trial-grundy', number: 30, chapter: 'trial', family: 'heaps', params: { heaps: [5, 8], unequal: true } satisfies HeapsParams },
  { id: 'trial-triple', number: 31, chapter: 'trial', family: 'flips', params: { rule: 'triple', rows: 1, cols: 8, on: [1, 2, 5, 7] } satisfies FlipsParams },
  { id: 'trial-corners', number: 32, chapter: 'trial', family: 'flips', params: { rule: 'corners', rows: 4, cols: 5, on: [7, 14, 18] } satisfies FlipsParams },
  { id: 'trial-run', number: 33, chapter: 'trial', family: 'flips', params: { rule: 'run', rows: 1, cols: 8, on: [3, 5, 7] } satisfies FlipsParams },
  { id: 'trial-pair', number: 34, chapter: 'trial', family: 'flips', params: { rule: 'pair', rows: 1, cols: 8, on: [2, 4, 6] } satisfies FlipsParams },
  { id: 'trial-branches', number: 35, chapter: 'trial', family: 'branches', params: {
    nodes: [[1.5, 0], [0.5, 1], [2.5, 1], [0, 2], [1, 2], [2.5, 2], [0, 3]], parent: [-1, 0, 0, 1, 1, 2, 3], gems: [0, 3, 2, 1, 2, 2, 1],
  } satisfies BranchesParams },
  { id: 'trial-souls', number: 36, chapter: 'trial', family: 'photons', params: {
    nodes: [[0, 1], [1, 0], [1, 2], [2, 1], [3, 0], [3, 2], [4, 1]],
    edges: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [1, 4], [2, 3], [2, 5], [3, 4], [3, 5], [3, 6], [4, 6], [5, 6]],
    photons: [1, 2, 3, 4], overlap: true,
  } satisfies PhotonsParams },
  { id: 'trial-loops', number: 37, chapter: 'trial', family: 'hackenbush', params: {
    nodes: [[0, 0], [0, 1], [-0.6, 2], [0.6, 2], [2, 0], [2, 1], [3.4, 1], [3.4, 0], [4, 2], [5.4, 0], [5.4, 1], [5.4, 2]],
    edges: [[0, 1], [1, 2], [1, 3], [2, 3], [4, 5], [5, 6], [6, 7], [6, 8], [9, 10], [10, 11]],
  } satisfies HackenbushParams },
  { id: 'trial-tree', number: 39, chapter: 'trial', family: 'hackenbush', params: {
    nodes: [[1, 0], [1, 1], [0, 1.9], [-1.1, 2.3], [-0.2, 3.1], [-0.9, 4], [1, 2.2], [1, 3.4], [0.3, 4.4], [1.7, 4.4], [2, 1.9], [3.1, 2.3], [2.2, 3.1], [2.9, 4]],
    edges: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [1, 6], [6, 7], [7, 8], [7, 9], [1, 10], [10, 11], [10, 12], [12, 13]],
    misere: true,
  } satisfies HackenbushParams },
  { id: 'trial-chocobar', number: 38, chapter: 'trial', family: 'chocobar', params: { rows: 5, cols: 7, mark: [2, 2] } satisfies ChocobarParams },

  // ---------- 숨김 ----------
  // 중반 장에 넣을 예정이라 숨겨 둔다. ID·문구·진행 기록은 그대로 유지한다.
  { id: 'stone-throw', number: 3, chapter: 'intro', family: 'stonethrow', params: { ground: 30, take: 3, hp: 10 } satisfies StoneThrowParams, hidden: true },
  // 무승부가 나는 게임이라 규칙을 정할 때까지 숨긴다.
  { id: 'tic-tactic-toe', number: 4, chapter: 'intro', family: 'nmok', params: tactic, hidden: true },
  // 가운데를 잡고 점대칭으로 따라 두면 이기지만, 가운데만 잡아도 수읽기로 이겨져 원리가 드러나지 않고 따로따로와 겹쳐 보류한다.
  { id: 'territory-3x4', number: 24, chapter: 'asymmetry', family: 'territory', params: { rows: 3, cols: 4 } satisfies SpacingParams, hidden: true },
  // 빼기로 했다. 쓸 수 있는 판도 5×5 하나뿐이다.
  { id: 'foxhounds-5x5', number: 27, chapter: 'asymmetry', family: 'foxhounds', params: { size: 5 } satisfies FoxParams, hidden: true },
];

/** 플레이어에게 보이는 레벨 */
export const levels: LevelDef[] = allLevels.filter((l) => !l.hidden);

/** 진리를 주는 레벨. 시험 장은 세지 않는다 */
export const countedLevels: LevelDef[] = levels.filter((l) => !chapters.find((c) => c.id === l.chapter)!.trial);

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
