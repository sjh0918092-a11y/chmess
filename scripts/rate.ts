// 런의 판마다 난이도(1~10)를 계산해 src/run/ratings.ts에 적는다: npm run rate
// 1·3·5수 앞까지만 읽는 가상의 플레이어가 편을 고르는 것부터 기계와 두고, 그 승률을 줄 세워 열로 나눈다.
// 원리를 깨닫는 것은 흉내 내지 못한다. 어긋나는 판은 ratings.ts의 tweaks에 손으로 적어 고친다.
import { readFileSync, writeFileSync } from 'node:fs';
import { chooseMove } from '../src/ai/tenacious';
import { getFamily } from '../src/families/registry';
import { solve } from '../src/solver/retrograde';
import { allBoards, boardKey, type Board } from '../src/run/boards';

const DEPTHS = [1, 3, 5], GAMES = 400;
let seed = 1;
const rng = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const pick = <T>(xs: T[]) => xs[Math.floor(rng() * xs.length)];

/** 편만 맞으면 어떻게 둬도 결과가 같고 수가 너무 많아 다 읽을 수 없는 계열: 끝까지 걸리는 수 */
const fixedLength = (b: Board): number | null => {
  if (b.family === 'polygon') return (b.params as { n: number }).n - 3;
  if (b.family === 'brussels') return 5 * (b.params as { crosses: number }).crosses - 2;
  return null;
};

function winRate(b: Board): number {
  const total = fixedLength(b);
  if (total !== null) return DEPTHS.reduce((sum, d) => sum + (d >= total ? 1 : 0.5), 0) / DEPTHS.length;
  const p = b.params as { n?: number; maxTake?: number };
  // 아주 많은 돌은 같은 비율로 줄여서 잰다
  const params = p.n! > 256 ? { ...p, n: p.n! / 1000, maxTake: p.maxTake! / 1000 } : b.params;
  const f = getFamily(b.family), start = f.init(params), sol = solve(f, start);
  const children = new Map<string, unknown[]>(), known = new Map<string, number>();
  const next = (s: unknown) => {
    const k = f.key(s);
    let c = children.get(k);
    if (!c) children.set(k, c = f.outcome(s) ? [] : f.moves(s).map((m) => f.play(s, m)));
    return c;
  };
  /** d수 앞까지 읽었을 때 둘 차례인 쪽이: 1 이김, -1 짐, 0 모름 */
  const read = (s: unknown, d: number): number => {
    const k = `${d}|${f.key(s)}`;
    let v = known.get(k);
    if (v === undefined) {
      const o = f.outcome(s);
      if (o) v = 'winner' in o && o.winner === f.toMove(s) ? 1 : -1;
      else if (d === 0) v = 0;
      else {
        const vs = next(s).map((t) => read(t, d - 1));
        v = vs.includes(-1) ? 1 : vs.every((x) => x === 1) ? -1 : 0;
      }
      known.set(k, v);
    }
    return v;
  };
  const right = sol.value(start).winner;
  const play = (d: number): boolean => {
    let s = start;
    for (;;) {
      const o = f.outcome(s);
      if (o) return 'winner' in o && o.winner === right;
      if (f.toMove(s) === right) {
        const c = next(s), good = c.filter((t) => read(t, d - 1) === -1), open = c.filter((t) => read(t, d - 1) === 0);
        s = pick(good.length ? good : open.length ? open : c);
      } else s = f.play(s, chooseMove(f, sol, s, rng));
    }
  };
  return DEPTHS.reduce((sum, d) => {
    let won = 0;
    for (let i = 0; i < GAMES; i++) if (play(d)) won++;
    return sum + (won / GAMES) * (read(start, d) ? 1 : 0.5);
  }, 0) / DEPTHS.length;
}

const rates = allBoards.map((b) => {
  const t = performance.now(), rate = winRate(b);
  if (process.argv.includes('--time')) console.log(boardKey(b).slice(0, 60), `${Math.round(performance.now() - t)}ms`);
  return { key: boardKey(b), rate };
});
// 승률이 높은 것부터 줄 세워 1~10으로 고르게 나눈다. 승률이 같으면 난이도도 같다
const sorted = rates.map((r) => r.rate).sort((a, b) => b - a);
const difficulty = (rate: number) => {
  const mid = (sorted.indexOf(rate) + sorted.lastIndexOf(rate)) / 2 / (sorted.length - 1);
  return Math.round((1 + 9 * mid) * 10) / 10;
};
const file = new URL('../src/run/ratings.ts', import.meta.url);
const old = readFileSync(file, 'utf8'), mark = '// ---- 아래는 npm run rate가 적는다. 손으로 고치지 않는다 ----';
writeFileSync(file, `${old.slice(0, old.indexOf(mark))}${mark}
export const ratings: Record<string, number> = {
${rates.map((r) => `  ${JSON.stringify(r.key)}: ${difficulty(r.rate)},`).join('\n')}
};
`);
