// 레벨 화면이 문제집에서 열렸는지 런에서 열렸는지에 따라 달라지는 것: 영혼·진리를 어디에 적는가, 머리글, 처음 보는 안내.
import { levelTexts, type LevelText } from '../content/ko/levels';
import { boardText, runIntro, runUi } from '../content/ko/run';
import { intro, type TalkLine } from '../content/ko/talks';
import { ui } from '../content/ko/ui';
import { chapters, levels, type LevelDef } from '../levels/levels';
import { truth } from '../levels/progression';
import { progress } from '../store/progress';
import { boardKey, run } from './run';

export interface Session {
  isRun: boolean;
  text: LevelText;
  /** 장-레벨 또는 층-판 */
  number: string;
  /** 이 장의 레벨 수 또는 이 층의 판 수 */
  count: number;
  /** 규칙 카드를 이미 봤는지 적는 이름 */
  rulesId: string;
  intro: { id: string; lines: TalkLine[] };
  noSoulToSpar: string;
  soul(): number;
  truth(): number;
  canSpar(): boolean;
  paySpar(): boolean;
  failEnds(): boolean;
  fail(): number;
  win(): number;
}

export function bookSession(lv: LevelDef): Session {
  const inChapter = levels.filter((l) => l.chapter === lv.chapter);
  return {
    isRun: false,
    text: levelTexts[lv.id],
    number: ui.levelLabel(chapters.findIndex((c) => c.id === lv.chapter) + 1, inChapter.indexOf(lv) + 1),
    count: inChapter.length,
    rulesId: lv.id,
    intro: { id: 'intro', lines: intro },
    noSoulToSpar: ui.noSoulToSpar,
    soul: () => progress.soul(),
    truth,
    canSpar: () => progress.canSpar(),
    paySpar: () => progress.paySpar(),
    failEnds: () => progress.failEndsGame(lv.id),
    fail: () => progress.fail(lv.id),
    win: () => progress.clear(lv.id),
  };
}

/** 런의 지금 판을 레벨 화면에 넘길 모양으로 만든다. ID에 판의 숫자가 들어 있어 풀이와 기보가 판마다 따로 남는다 */
export function runLevel(): { level: LevelDef; session: Session } {
  const { floor, room, floors } = run.current(), board = run.board();
  return {
    level: { id: boardKey(board), number: 0, chapter: '', family: board.family, params: board.params },
    session: {
      isRun: true,
      text: boardText(board),
      number: ui.levelLabel(floor + 1, room + 1),
      count: floors[floor].length,
      rulesId: `run:${board.family}`,
      intro: { id: 'run-intro', lines: runIntro },
      noSoulToSpar: runUi.lastSoul,
      soul: () => run.soul(),
      truth: () => run.truth(),
      canSpar: () => run.canSpar(),
      paySpar: () => run.paySpar(),
      failEnds: () => run.failEnds(),
      fail: () => run.fail(),
      win: () => run.win(),
    },
  };
}
