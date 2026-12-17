import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapters, chapterLevels, levelById, levelCode, nextLevel } from '../src/levels/levels';
import { isChapterComplete, isChapterUnlocked, isUnlocked } from '../src/levels/progression';
import { progress } from '../src/store/progress';

test('첫 문제 두 무더기는 처음부터 열려 있고, 깨면 대칭 장이 나머지 입문 진행과 독립적으로 열린다', () => {
  progress.reset();
  const gateway = levelById('two-piles-gate')!;
  const symmetry = chapters.find((ch) => ch.id === 'symmetry')!;
  const first = levelById('two-piles-unequal')!;
  assert.deepEqual(chapterLevels('intro').map((l) => l.id), ['two-piles-gate', 'take-12', 'chocobreak-4x6', 'domineering-4x4', 'hackenbush-1']);
  assert.equal(levelById('tic-tactic-toe'), undefined);
  assert.equal(levelCode(gateway), '1-1');
  assert.equal(levelById('tictactoe'), undefined);
  assert.equal(isUnlocked(gateway), true);
  assert.equal(isUnlocked(levelById('take-12')!), false);
  assert.equal(isChapterUnlocked(symmetry), false);
  assert.equal(isUnlocked(first), false);
  progress.clear(gateway.id);
  assert.equal(isUnlocked(levelById('take-12')!), true);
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
  assert.equal(nextLevel('two-piles-gate')?.id, 'take-12');
  assert.equal(nextLevel('spacing-3x3'), undefined);
  assert.equal(nextLevel('missing'), undefined);
});

test('입문의 초콜릿 쪼개기를 깨면 불변량 장이 열리고, 아주 큰 초콜릿 쪼개기 → 정이십각형 자르기 → 브뤼셀 새싹 순서다', () => {
  progress.reset();
  const invariant = chapters.find((ch) => ch.id === 'invariant')!;
  const big = levelById('chocobreak-30x30')!;
  assert.deepEqual(chapterLevels('invariant').map((l) => l.id), ['chocobreak-30x30', 'polygon-20', 'brussels-2']);
  assert.equal(levelCode(big), '4-1');
  assert.equal(isChapterUnlocked(invariant), false);
  assert.equal(isUnlocked(big), false);
  progress.clear('chocobreak-4x6');
  assert.equal(isChapterUnlocked(invariant), true);
  assert.equal(isUnlocked(big), true);
  assert.equal(nextLevel('chocobreak-4x6')?.id, 'domineering-4x4');
  progress.reset();
});
