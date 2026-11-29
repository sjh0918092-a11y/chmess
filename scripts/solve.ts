// 모든 레벨을 솔버로 풀고 정답·상태 수·결정적 첫수를 출력한다: npm run solve
import { levels } from '../src/levels/levels';
import { getFamily } from '../src/families/registry';
import { solve } from '../src/solver/retrograde';
import { keyMoves } from '../src/solver/analysis';

for (const lv of levels) {
  const fam = getFamily(lv.family);
  const start = fam.init(lv.params);
  const t = performance.now();
  const sol = solve(fam, start);
  const ms = (performance.now() - t).toFixed(0);
  const km = keyMoves(fam, sol, start);
  console.log(`#${lv.number} ${lv.id}: ${sol.verdict(start)} | 상태 ${sol.stateCount} | ${ms}ms | 최선 첫수 ${km.moves.map((m) => fam.label(start, m)).join(', ')} (${km.all ? '전부' : '일부'}) | 깊이 ${sol.value(start).depth}`);
}
