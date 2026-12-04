import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapters, chapterLevels, levelById, levelCode, nextLevel } from '../src/levels/levels';
import { isChapterComplete, isChapterUnlocked, isUnlocked } from '../src/levels/progression';
import { progress } from '../src/store/progress';

test('관문은 튜토리얼 뒤에 열리고, 챕터는 나머지 입문 진행과 독립적이다', () => {
  progress.reset();
  const gateway = levelById('two-piles-gate')!;
  const symmetry = chapters.find((ch) => ch.id === 'symmetry')!;
  const first = levelById('two-piles-unequal')!;
  assert.equal(isUnlocked(gateway), false);
  assert.equal(isChapterUnlocked(symmetry), false);
  assert.equal(isUnlocked(first), false);
  progress.clear('tictactoe');
  assert.equal(isUnlocked(gateway), true);
  assert.equal(progress.level('tic-tactic-toe').cleared, false);
  progress.clear(gateway.id);
  assert.equal(isChapterUnlocked(symmetry), true);
  assert.equal(isUnlocked(first), true);
  assert.equal(isUnlocked(levelById('spacing-4x4')!), false);
  assert.equal(isChapterComplete(symmetry), false);
  progress.clear(first.id);
  assert.equal(isUnlocked(levelById('spacing-4x4')!), true);
  assert.equal(isUnlocked(levelById('spacing-3x3')!), false);
  progress.clear('spacing-4x4');
  assert.equal(isUnlocked(levelById('spacing-3x3')!), true);
  assert.equal(isChapterComplete(symmetry), false);
  progress.clear('spacing-3x3');
  assert.equal(isChapterComplete(symmetry), true);
  assert.equal(progress.level('take-12').cleared, false);
  progress.reset();
  assert.equal(isChapterUnlocked(symmetry), false);
  assert.equal(isChapterComplete(symmetry), false);
});

test('레벨 번호는 장마다 시작하고 다음 레벨이 다른 장으로 넘어가지 않는다', () => {
  assert.deepEqual(chapterLevels('symmetry').map(levelCode), ['2-1', '2-2', '2-3']);
  assert.equal(nextLevel('two-piles-unequal')?.id, 'spacing-4x4');
  assert.equal(nextLevel('two-piles-gate'), undefined);
  assert.equal(nextLevel('spacing-3x3'), undefined);
  assert.equal(nextLevel('missing'), undefined);
});
