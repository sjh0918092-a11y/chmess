// 레벨 화면이 문제집에서 열렸는지 런에서 열렸는지에 따라 달라지는 것: 영혼을 어디에 적는가, 머리글, 처음 보는 안내.
import { levelTexts, type LevelText } from '../content/ko/levels';
import { boardText, rulesKey, runIntro, runUi } from '../content/ko/run';
import { intro, type TalkLine } from '../content/ko/talks';
import { ui } from '../content/ko/ui';
import type { TakeawayParams } from '../families/takeaway';
import { chapters, levels, type LevelDef } from '../levels/levels';
import { truth } from '../levels/progression';
import { progress } from '../store/progress';
import type { RatedPlace } from '../store/playRatings';
import { boards, kindOf } from './boards';
import { floorPlans } from './rules';
import { boardKey, run, type Place } from './run';

/** 런의 판에만 있는 것 */
export interface RunPlace {
  gate: boolean;
  at: Place;
  /** 방금 이겨서 이 층의 관문이 처음 열렸는가 */
  openedGate(): boolean;
}

export interface Session {
  /** 문제집이면 없다 */
  run?: RunPlace;
  text: LevelText;
  /** 장-레벨 또는 층-판 */
  number: string;
  /** 이 장의 레벨 수 또는 이 층의 판 수 */
  count: number;
  /** 규칙 카드를 이미 봤는지 적는 이름 */
  rulesId: string;
  intro: { id: string; lines: TalkLine[] };
  noSoulToSpar: string;
  /** 연습 대국에 영혼을 내지 않는다(시험 장) */
  freeSpar?: boolean;
  /** 지금 연습 한 판의 값. 물건이 있으면 0일 수 있다 */
  sparCost(): number;
  /** 연습에서 이겼을 때 */
  wonSpar?(): void;
  soul(): number;
  /** 문제집의 진리. 런에서는 이번 런에서 이긴 판의 수다 */
  truth(): number;
  canSpar(): boolean;
  paySpar(): boolean;
  failEnds(): boolean;
  fail(): number;
  win(): number;
}

export function bookSession(lv: LevelDef): Session {
  const inChapter = levels.filter((l) => l.chapter === lv.chapter);
  const book: Session = {
    text: levelTexts[lv.id],
    number: ui.levelLabel(chapters.findIndex((c) => c.id === lv.chapter) + 1, inChapter.indexOf(lv) + 1),
    count: inChapter.length,
    rulesId: lv.id,
    intro: { id: 'intro', lines: intro },
    noSoulToSpar: ui.noSoulToSpar,
    soul: () => progress.soul(),
    truth,
    sparCost: () => 1,
    canSpar: () => progress.canSpar(),
    paySpar: () => progress.paySpar(),
    failEnds: () => progress.failEndsGame(lv.id),
    fail: () => progress.fail(lv.id),
    win: () => progress.clear(lv.id),
  };
  if (!chapters.find((c) => c.id === lv.chapter)?.trial) return book;
  // 시험 장: 영혼을 내지도 잃지도 얻지도 않는다. 이긴 것만 적는다
  return { ...book, freeSpar: true, canSpar: () => true, paySpar: () => true, failEnds: () => false, fail: () => 0, win: () => { progress.markCleared(lv.id); return 0; } };
}

/** 주소의 이름 → 자리. run-1-2는 첫 세트의 둘째 판, run-gate는 관문이다 */
export function parsePlace(hash: string): Place | null {
  if (hash === 'run-gate') return 'gate';
  const m = /^run-(\d+)-(\d+)$/.exec(hash);
  return m ? { set: Number(m[1]) - 1, room: Number(m[2]) - 1 } : null;
}
export const placeHash = (at: Place) => (at === 'gate' ? 'run-gate' : `run-${at.set + 1}-${at.room + 1}`);

/** 층 안에서 매긴 차례. 세트 순서대로 이어 세고 관문이 마지막이다 */
export function placeNumber(at: Place): { index: number; count: number } {
  const { floors, floor } = run.current(), { sets } = floors[floor], sizes = sets.map((s) => s.length);
  const count = sizes.reduce((a, b) => a + b, 0) + 1;
  return { index: at === 'gate' ? count : sizes.slice(0, at.set).reduce((a, b) => a + b, 0) + at.room + 1, count };
}

/** 개발용 난이도 매기기에 넘길 지금 층의 판 */
export function ratedPlace(at: Place): RatedPlace | null {
  const board = run.board(at);
  if (!board) return null;
  const { floor } = run.current(), key = boardKey(board), plan = floorPlans[floor];
  return {
    floor: floor + 1, place: at === 'gate' ? at : { set: at.set + 1, room: at.room + 1 },
    game: boardText(board).name.replace(/\u00a0/g, ' '), kind: kindOf(board), board: key, params: board.params,
    difficulty: boards.find((b) => boardKey(b) === key)?.difficulty ?? null, target: at === 'gate' ? plan.gate : plan.set[at.room],
  };
}

/** 지금 층의 열린 판을 레벨 화면에 넘길 모양으로 만든다. 잠겼거나 이긴 판이면 없다. ID에 판의 숫자가 들어 있어 기보가 판마다 따로 남는다 */
export function runLevel(at: Place): { level: LevelDef; session: Session } | null {
  const board = run.board(at);
  if (!board || run.state(at) !== 'open') return null;
  const { floor } = run.current(), { index, count } = placeNumber(at), wasOpen = run.gateOpen();
  return {
    level: {
      id: boardKey(board), number: 0, chapter: '', family: board.family, params: board.params,
      calculator: board.family === 'takeaway' && (board.params as TakeawayParams).n > 256,
    },
    session: {
      run: { gate: at === 'gate', at, openedGate: () => at !== 'gate' && !wasOpen && run.gateOpen() },
      text: boardText(board),
      number: ui.levelLabel(floor + 1, index),
      count,
      rulesId: `run:${rulesKey(board)}`,
      intro: { id: 'run-intro-2', lines: runIntro },
      noSoulToSpar: runUi.lastSoul,
      soul: () => run.soul(),
      truth: () => run.wins(),
      sparCost: () => run.sparCost(at),
      wonSpar: () => run.wonSpar(at),
      canSpar: () => run.canSpar(at),
      paySpar: () => run.paySpar(at),
      failEnds: () => run.failEnds(at),
      fail: () => run.fail(at),
      win: () => run.win(at),
    },
  };
}
