import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getFamily } from '../src/families/registry';
import { allLevels, levels } from '../src/levels/levels';
import { solve } from '../src/solver/retrograde';

for (const level of allLevels) {
  test(`${level.id}: 솔버 상태 수는 500,000 이하이다`, (t) => {
    const family = getFamily(level.family);
    const solution = solve(family, family.init(level.params));
    t.diagnostic(`상태 수: ${solution.stateCount}`);
    assert.ok(solution.stateCount <= 500_000,
      `${level.id}: 상태 수 ${solution.stateCount}개가 한도 500,000개를 초과했습니다.`);
  });
}

// 답은 선공 필승과 후공 필승뿐이라 보이는 레벨에 무승부 게임이 있으면 안 된다.
for (const level of levels) {
  test(`${level.id}: 무승부가 아니라 어느 한쪽의 필승이다`, () => {
    const family = getFamily(level.family);
    const start = family.init(level.params);
    assert.notEqual(solve(family, start).verdict(start), 'DRAW');
  });
}
