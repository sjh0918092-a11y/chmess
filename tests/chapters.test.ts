import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chapters, chapterLevels, levelById, levelCode, nextLevel } from '../src/levels/levels';
import { FIRST_TRUTH, chaptersOpenedBetween, isChapterComplete, isChapterUnlocked, isUnlocked, truth } from '../src/levels/progression';
import { bookSession } from '../src/run/session';
import { progress } from '../src/store/progress';

const chapter = (id: string) => chapters.find((ch) => ch.id === id)!;

test('입문 세 문제는 차례로 열리고, 모두 깨면(진리 4) 세 장이 한꺼번에 열린다', () => {
  progress.reset();
  const intro = chapterLevels('intro');
  assert.deepEqual(intro.map((l) => l.id), ['two-piles-gate', 'take-12', 'domineering-4x4']);
  assert.equal(levelCode(intro[0]), '1-1');
  assert.equal(levelById('tic-tactic-toe'), undefined);
  assert.equal(levelById('tictactoe'), undefined);
  const wave = ['symmetry', 'np', 'invariant'].map(chapter);
  intro.forEach((lv, i) => {
    assert.equal(truth(), 1 + i);
    assert.equal(isUnlocked(lv), true);
    if (intro[i + 1]) assert.equal(isUnlocked(intro[i + 1]), false);
    for (const ch of wave) assert.equal(isChapterUnlocked(ch), false);
    progress.clear(lv.id);
  });
  assert.equal(truth(), 4);
  assert.equal(isChapterComplete(chapter('intro')), true);
  for (const ch of wave) {
    assert.equal(isChapterUnlocked(ch), true);
    assert.equal(isUnlocked(chapterLevels(ch.id)[0]), true);
    assert.equal(isUnlocked(chapterLevels(ch.id)[1]), false);
  }
  assert.equal(isChapterUnlocked(chapter('sum')), false);
  progress.reset();
  assert.equal(truth(), 1);
  assert.equal(isChapterUnlocked(wave[0]), false);
});

test('진리는 하나에서 시작해 처음 깬 레벨만 세고, 실패나 다시 깨기로는 변하지 않는다', () => {
  progress.reset();
  progress.clear('two-piles-gate');
  progress.clear('two-piles-gate');
  progress.fail('take-12');
  progress.clear('tic-tactic-toe'); // 숨긴 레벨의 옛 기록은 세지 않는다
  assert.equal(truth(), 2);
  progress.reset();
});

test('합 장은 진리 13에 열리고, 어느 장에서 모았는지는 상관없다', () => {
  progress.reset();
  for (const id of ['intro', 'np', 'invariant']) for (const lv of chapterLevels(id)) progress.clear(lv.id);
  assert.equal(truth(), 13);
  assert.equal(isChapterUnlocked(chapter('sum')), true);
  assert.equal(isChapterComplete(chapter('symmetry')), false);
  assert.deepEqual(chapterLevels('sum').map((l) => l.id), ['three-piles-123', 'three-piles-345', 'hackenbush-1']);
  assert.deepEqual(chaptersOpenedBetween(3, 4).map((ch) => ch.id), ['symmetry', 'np', 'invariant']);
  assert.deepEqual(chaptersOpenedBetween(12, 13).map((ch) => ch.id), ['sum']);
  assert.deepEqual(chaptersOpenedBetween(4, 4), []);
  progress.reset();
});

test('모든 장은 먼저 열리는 장만 깨서 열 수 있고, 입문 다음 묶음부터는 두 문제 이상 남기고도 열린다', () => {
  for (const ch of chapters) {
    if (!ch.truth) continue;
    const reachable = chapters.filter((c) => !c.trial && (c.truth ?? 0) < ch.truth!).flatMap((c) => chapterLevels(c.id)).length + FIRST_TRUTH;
    const introOnly = ch.truth === chapterLevels('intro').length + FIRST_TRUTH;
    assert.ok(reachable - ch.truth >= (introOnly ? 0 : 2), `${ch.id}: 최대 ${reachable}, 조건 ${ch.truth}`);
  }
});

test('시험 장은 처음부터 모두 열려 있고, 이겨도 져도 진리와 영혼이 그대로다', () => {
  progress.reset();
  const trial = chapterLevels('trial');
  assert.equal(trial.length, 12);
  for (const lv of trial) {
    assert.equal(isUnlocked(lv), true);
    const s = bookSession(lv), soul = s.soul();
    assert.equal(s.paySpar(), true);
    assert.equal(s.failEnds(), false);
    assert.equal(s.fail(), 0);
    assert.equal(s.win(), 0);
    assert.equal(progress.level(lv.id).cleared, true);
    assert.equal(s.soul(), soul);
  }
  assert.equal(truth(), 1);
  assert.equal(isUnlocked(chapterLevels('intro')[1]), false);
  progress.reset();
});

test('레벨 번호는 장마다 시작하고 다음 레벨이 다른 장으로 넘어가지 않는다', () => {
  assert.deepEqual(chapterLevels('symmetry').map(levelCode), ['2-1', '2-2', '2-3']);
  assert.equal(nextLevel('two-piles-unequal')?.id, 'spacing-4x4');
  assert.equal(nextLevel('two-piles-gate')?.id, 'take-12');
  assert.equal(nextLevel('spacing-3x3'), undefined);
  assert.equal(nextLevel('missing'), undefined);
});

test('불변량 장은 해체 → 해체 2 → 정이십각형 자르기 → 브뤼셀 새싹 순서다', () => {
  assert.deepEqual(chapterLevels('invariant').map((l) => l.id), ['chocobreak-4x6', 'chocobreak-30x30', 'polygon-20', 'brussels-2']);
  assert.equal(levelCode(levelById('chocobreak-30x30')!), '4-2');
  assert.equal(nextLevel('chocobreak-4x6')?.id, 'chocobreak-30x30');
  assert.equal(nextLevel('domineering-4x4'), undefined);
});
