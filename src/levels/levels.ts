// 레벨 데이터: 계열 ID + 파라미터 + 시작 상태.
// 정답은 여기에 적지 않는다. 실행할 때 솔버가 계산한다.
// 이름·규칙·튜토리얼 같은 문구는 content/<언어>/levels.ts 에 있다.
import type { NmokParams } from '../families/nmok';
import type { StoneThrowParams } from '../families/stonethrow';
import type { TakeawayParams } from '../families/takeaway';

export type Phase = 'rules' | 'research' | 'spar' | 'answer' | 'proof';

export interface LevelDef {
  id: string;
  number: number;
  chapter: string;
  family: string;
  params: unknown;
}

export interface ChapterDef {
  id: string;
}

export const chapters: ChapterDef[] = [{ id: 'intro' }];

const ttt: NmokParams = { rows: 3, cols: 3, k: 3 };
const tactic: NmokParams = { rows: 3, cols: 3, k: 3, capture: true, captureDiagonal: true };

export const levels: LevelDef[] = [
  { id: 'tictactoe', number: 1, chapter: 'intro', family: 'nmok', params: ttt },
  { id: 'take-12', number: 2, chapter: 'intro', family: 'takeaway', params: { n: 12, maxTake: 3 } satisfies TakeawayParams },
  { id: 'take-12-misere', number: 3, chapter: 'intro', family: 'takeaway', params: { n: 12, maxTake: 3, misere: true } satisfies TakeawayParams },
  { id: 'stone-throw', number: 4, chapter: 'intro', family: 'stonethrow', params: { ground: 30, take: 3, hp: 10 } satisfies StoneThrowParams },
  { id: 'tic-tactic-toe', number: 5, chapter: 'intro', family: 'nmok', params: tactic },
];

export const levelById = (id: string) => levels.find((l) => l.id === id);
export const nextLevel = (id: string) => levels[levels.findIndex((l) => l.id === id) + 1];
