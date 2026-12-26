import assert from 'node:assert/strict';
import { test } from 'node:test';
import { progress, SOUL_MAX, SOUL_MIN, SOUL_START } from '../src/store/progress';

test('영혼은 8에서 시작하고 연습 대국마다 1씩 내며 1 이상일 때만 둘 수 있다', () => {
  progress.reset();
  assert.equal(SOUL_START, 8);
  assert.equal(SOUL_MAX, 10);
  assert.equal(SOUL_MIN, 0);
  assert.equal(progress.soul(), SOUL_START);
  for (let i = 0; i < SOUL_START; i++) assert.equal(progress.paySpar(), true);
  assert.equal(progress.soul(), 0);
  assert.equal(progress.canSpar(), false);
  assert.equal(progress.paySpar(), false);
  assert.equal(progress.soul(), 0);
  progress.reset();
});

test('증명 실패는 −2, 첫 클리어는 +3이고 깬 레벨에서는 오가지 않는다', () => {
  progress.reset();
  for (let i = 0; i < 5; i++) progress.paySpar(); // 3
  assert.equal(progress.fail('take-12'), 2);
  assert.equal(progress.soul(), 1);
  assert.equal(progress.clear('take-12'), 3);
  assert.equal(progress.soul(), 4);
  assert.equal(progress.clear('take-12'), 0);
  assert.equal(progress.fail('take-12'), 0);
  assert.equal(progress.soul(), 4);
  progress.reset();
});

test('영혼은 10을 넘는 몫을 버린다', () => {
  progress.reset();
  assert.equal(progress.clear('take-12'), 2); // 8 → 10에서 멈춤
  assert.equal(progress.soul(), SOUL_MAX);
  assert.equal(progress.clear('two-piles-gate'), 0);
  assert.equal(progress.soul(), SOUL_MAX);
  progress.reset();
});

test('도전에 져서 영혼이 0 이하가 되면 잠에서 깨고, 1이라도 남거나 깬 레벨이면 아니다', () => {
  progress.reset();
  for (let i = 0; i < 5; i++) progress.paySpar(); // 3
  assert.equal(progress.failEndsGame('two-piles-gate'), false); // 3 → 1
  progress.reset();
  for (let i = 0; i < 3; i++) progress.fail('two-piles-gate'); // 8 → 2
  assert.equal(progress.soul(), 2);
  assert.equal(progress.failEndsGame('two-piles-gate'), true); // 2 → 0
  progress.fail('two-piles-gate');
  assert.equal(progress.soul(), 0);
  assert.equal(progress.failEndsGame('two-piles-gate'), true); // 0 → −2
  progress.reset();
  for (let i = 0; i < 7; i++) progress.paySpar(); // 1
  assert.equal(progress.failEndsGame('two-piles-gate'), true); // 1 → −1
  assert.equal(progress.fail('two-piles-gate'), 1); // 남은 만큼만 잃고 0이 된다
  assert.equal(progress.soul(), 0);
  assert.equal(progress.canSpar(), false);
  assert.equal(progress.clear('two-piles-gate'), 3); // 이기면 다시 돌려받는다
  assert.equal(progress.soul(), 3);
  progress.reset();
  for (let i = 0; i < 8; i++) progress.paySpar(); // 0
  progress.clear('take-12'); // 3
  for (let i = 0; i < 2; i++) progress.paySpar(); // 1
  assert.equal(progress.failEndsGame('take-12'), false); // 깬 레벨은 영혼이 오가지 않는다
  progress.reset();
});
