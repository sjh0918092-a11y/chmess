import { progress } from '../store/progress';
import { chapters, chapterLevels, countedLevels, type ChapterDef, type LevelDef } from './levels';

/** 아무것도 깨지 않아도 갖고 있는 진리. 꿈속에서도 의심할 수 없는 하나, 나는 생각한다 고로 존재한다. */
export const FIRST_TRUTH = 1;

/** 진리: 처음의 하나와 처음 깬 레벨 수. 따로 저장하지 않고 클리어 기록에서 센다. 줄거나 쓰이지 않는다. */
export function truth(): number {
  return FIRST_TRUTH + countedLevels.filter((l) => progress.level(l.id).cleared).length;
}

export function isChapterUnlocked(ch: ChapterDef): boolean {
  return truth() >= (ch.truth ?? 0);
}

/** 진리가 before에서 after로 오르면서 새로 열린 장 */
export function chaptersOpenedBetween(before: number, after: number): ChapterDef[] {
  return chapters.filter((ch) => ch.truth !== undefined && before < ch.truth && ch.truth <= after);
}

export function isUnlocked(lv: LevelDef): boolean {
  if (progress.level(lv.id).cleared) return true;
  const ch = chapters.find((c) => c.id === lv.chapter);
  if (!ch || !isChapterUnlocked(ch)) return false;
  if (ch.trial) return true;
  const list = chapterLevels(ch.id);
  const i = list.indexOf(lv);
  return i === 0 || (i > 0 && progress.level(list[i - 1].id).cleared);
}

export function isChapterComplete(ch: ChapterDef): boolean {
  const list = chapterLevels(ch.id);
  return list.length > 0 && list.every((l) => progress.level(l.id).cleared);
}
