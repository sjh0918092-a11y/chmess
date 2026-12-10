import assert from 'node:assert/strict';
import { test } from 'node:test';
import { progress, SOUL_MAX, SOUL_MIN, SOUL_START } from '../src/store/progress';

test('영혼은 최대치(8)에서 시작하고 연습 대국마다 1씩 내며 1 이상일 때만 둘 수 있다', () => {
  progress.reset();
  assert.equal(SOUL_START, SOUL_MAX);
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

test('영혼은 −8 아래로 내려가지 않고 8을 넘는 몫은 버린다', () => {
  progress.reset();
  for (let i = 0; i < 10; i++) progress.fail('two-piles-gate');
  assert.equal(progress.soul(), SOUL_MIN);
  assert.equal(progress.fail('two-piles-gate'), 0);
  progress.reset();
  for (let i = 0; i < 2; i++) progress.paySpar(); // 6
  assert.equal(progress.clear('take-12'), 2); // 8에서 멈춤
  assert.equal(progress.soul(), SOUL_MAX);
  assert.equal(progress.clear('two-piles-gate'), 0);
  progress.reset();
});

test('빚이 −8을 넘게 되는 도전 실패는 게임 오버이고, 깬 레벨이나 한도 안이면 아니다', () => {
  progress.reset();
  for (let i = 0; i < 7; i++) progress.fail('two-piles-gate'); // 8 → −6
  assert.equal(progress.soul(), -6);
  assert.equal(progress.failEndsGame('two-piles-gate'), false); // −6 → −8은 한도 안
  progress.fail('two-piles-gate');
  assert.equal(progress.soul(), SOUL_MIN);
  assert.equal(progress.failEndsGame('two-piles-gate'), true); // −8 → −10
  progress.reset();
  for (let i = 0; i < 15; i++) progress.paySpar(); // 8 → 0 (그 뒤는 못 냄)
  progress.clear('take-12');
  for (let i = 0; i < 6; i++) progress.fail('two-piles-gate'); // 3 → −8
  assert.equal(progress.failEndsGame('take-12'), false); // 깬 레벨은 영혼이 오가지 않는다
  progress.reset();
});
