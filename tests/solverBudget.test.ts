import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getFamily } from '../src/families/registry';
import { allLevels } from '../src/levels/levels';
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
