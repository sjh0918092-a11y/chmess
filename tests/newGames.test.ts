import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../src/families/cars';
import { hackenbush, type HackenbushParams } from '../src/families/hackenbush';
import { photons } from '../src/families/photons';
import { pins } from '../src/families/pins';
import { getFamily } from '../src/families/registry';
import { robots } from '../src/families/robots';
import { staircase } from '../src/families/staircase';
import { allBoards } from '../src/run/boards';
import { solve } from '../src/solver/retrograde';

test('계단: 보석은 바로 아래 단으로만 내려가고, 모두 바닥에 닿으면 둘 차례인 쪽이 진다', () => {
  let s = staircase.init({ steps: [1, 2] });
  assert.equal(staircase.moves(s).length, 3);
  s = staircase.play(s, { from: 2, count: 2 });
  assert.deepEqual(s.gems, [0, 3, 0]);
  assert.throws(() => staircase.play(s, { from: 1, count: 4 }));
  assert.throws(() => staircase.play(s, { from: 0, count: 1 }));
  assert.deepEqual(staircase.outcome(staircase.play(s, { from: 1, count: 3 })), { winner: 1 });
});

test('간격: 왼쪽 빈칸으로만 가고 앞차를 지나치지 못하며, 왼쪽 끝부터 붙어 서면 끝난다', () => {
  const s = cars.init({ length: 6, cars: [2, 5] });
  assert.deepEqual(cars.moves(s).map((m) => `${m.from}-${m.to}`), ['2-1', '2-0', '5-4', '5-3']);
  assert.throws(() => cars.play(s, { from: 5, to: 2 }));
  assert.throws(() => cars.play(s, { from: 5, to: 1 }));
  assert.throws(() => cars.play(s, { from: 2, to: 3 }));
  assert.equal(cars.outcome(s), null);
  assert.deepEqual(cars.outcome(cars.init({ length: 6, cars: [0, 1] })), { winner: 1 });
});

test('충돌: 지나칠 수 있고, 만나면 둘 다 사라지며, 0번에 들어가면 사라진다', () => {
  const s = robots.init({ zones: 7, robots: [2, 4, 7] });
  assert.equal(robots.moves(s).length, 13);
  assert.deepEqual(robots.play(s, { from: 7, to: 4 }).at, [2]);
  assert.deepEqual(robots.play(s, { from: 7, to: 3 }).at, [2, 3, 4]);
  assert.deepEqual(robots.play(s, { from: 2, to: 0 }).at, [4, 7]);
  assert.throws(() => robots.play(s, { from: 2, to: 3 }));
});

test('에너지 충돌: 화살표로만 가고, 만나면 둘 다, 출구에서는 하나만 사라진다', () => {
  const s = photons.init({ nodes: [[0, 0], [1, 1], [2, 0]], edges: [[0, 1], [0, 2], [1, 2]], photons: [0, 1] });
  assert.equal(photons.moves(s).length, 3);
  assert.deepEqual(photons.play(s, { from: 0, to: 1 }).at, []);
  assert.deepEqual(photons.play(s, { from: 0, to: 2 }).at, [1]);
  assert.throws(() => photons.play(s, { from: 1, to: 0 }));
  assert.throws(() => photons.init({ nodes: [[0, 0], [1, 0], [2, 0]], edges: [[0, 2]], photons: [0] }));
});

test('콘: 하나나 붙어 선 둘만 쓰러지고, 빈자리를 사이에 두면 함께 쓰러지지 않는다', () => {
  const s = pins.init({ row: 'II.I' });
  assert.deepEqual(pins.moves(s).map((m) => pins.label(s, m)), ['1', '1-2', '2', '4']);
  assert.equal(pins.play(s, { at: 0, count: 2 }).row, '...I');
  assert.throws(() => pins.play(s, { at: 1, count: 2 }));
  assert.deepEqual(pins.outcome(pins.init({ row: '..' })), { winner: 1 });
});

test('새 게임의 판: 아무렇게나 두어도 늘 끝나고, 둘 수가 없을 때만 끝난다', () => {
  let seed = 7;
  const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const b of allBoards.filter((x) => ['staircase', 'cars', 'robots', 'photons', 'pins'].includes(x.family))) {
    const f = getFamily(b.family);
    for (let game = 0; game < 20; game++) {
      let s = f.init(b.params), n = 0;
      while (!f.outcome(s)) {
        const moves = f.moves(s);
        assert.ok(moves.length > 0 && n++ < 100);
        s = f.play(s, moves[Math.floor(rng() * moves.length)]);
      }
      assert.equal(f.moves(s).length, 0);
    }
  }
});

test('골절 4: 한 그루는 마지막 뼈를 떨어뜨린 쪽이 지므로, 밑동을 부러뜨려 바로 이길 수 없다', () => {
  const singles = allBoards.filter((b) => b.family === 'hackenbush' && (b.params as HackenbushParams).misere), winners = new Set<unknown>();
  assert.ok(singles.length > 0);
  for (const b of singles) {
    const start = hackenbush.init(b.params as HackenbushParams);
    assert.equal(start.p.nodes.filter(([, y]) => y === 0).length, 1);
    assert.deepEqual(hackenbush.outcome(hackenbush.play(start, 0)), { winner: 1 });
    // 밑동은 아무도 건드리지 않으니, 그 위의 가지만 두고 보통 규칙으로 겨루는 것과 같다
    const top = hackenbush.init({ nodes: start.p.nodes.slice(1).map(([x, y]) => [x, y === 1 ? 0 : y]), edges: start.p.edges.slice(1).map(([a, c]) => [a - 1, c - 1]) });
    const winner = solve(hackenbush, start).value(start).winner;
    assert.equal(winner, solve(hackenbush, top).value(top).winner);
    winners.add(winner);
  }
  assert.equal(winners.size, 2);
});
