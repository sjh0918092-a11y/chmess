import { progress } from '../store/progress';
import { chapters, chapterLevels, type ChapterDef, type LevelDef } from './levels';

export function isChapterUnlocked(ch: ChapterDef): boolean {
  return !ch.unlockAfter || progress.level(ch.unlockAfter).cleared;
}

export function isUnlocked(lv: LevelDef): boolean {
  if (progress.level(lv.id).cleared) return true;
  const ch = chapters.find((c) => c.id === lv.chapter);
  if (!ch || !isChapterUnlocked(ch)) return false;
  if (lv.unlockAfter) return progress.level(lv.unlockAfter).cleared;
  const list = chapterLevels(ch.id);
  const i = list.indexOf(lv);
  return i === 0 || (i > 0 && progress.level(list[i - 1].id).cleared);
}

export function isChapterComplete(ch: ChapterDef): boolean {
  const list = chapterLevels(ch.id);
  return list.length > 0 && list.every((l) => progress.level(l.id).cleared);
}
