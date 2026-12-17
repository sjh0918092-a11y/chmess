import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { ARM, brussels, brusselsCheck, armTip, fullPath, type BrusselsMove, type BrusselsState } from '../src/families/brussels';
import { brusselsBoundaryMoves } from '../src/families/brusselsGeometry';
import { smoothBrusselsMove } from '../src/families/brusselsCurves';
import { HistoryTree } from '../src/core/historyTree';
import { solve } from '../src/solver/retrograde';
import { chooseMove } from '../src/ai/tenacious';

const start = () => brussels.init({ crosses: 2 });

test('브뤼셀 새싹: 처음엔 십자 2개, 빈 팔 8개', () => {
  const s = start();
  assert.equal(s.crosses.length, 2);
  assert.equal(s.arms.filter((a) => !a.used).length, 8);
  assert.equal(brussels.outcome(s), null);
});

test('선을 그으면 두 팔이 쓰이고 선 위에 빈 팔 두 개짜리 십자가 생긴다', () => {
  const s = start();
  // 1번 십자의 위 팔(0)과 2번 십자의 위 팔(4)을 위로 돌아 잇는다
  const m = { a: 0, b: 4, path: [160, 150, 320, 150] };
  assert.ok(brusselsCheck(s, m));
  const t = brussels.play(s, m);
  assert.equal(t.turn, 1);
  assert.equal(t.crosses.length, 3);
  assert.equal(t.arms[0].used && t.arms[4].used, true);
  assert.equal(t.arms.filter((a) => !a.used).length, 8);
  assert.equal(brussels.label(s, m), '1-5');
});

test('다른 선이나 팔에 닿는 선, 같은 팔끼리, 쓴 팔은 그을 수 없다', () => {
  const s = start();
  // 1번 십자 오른쪽 팔(1)에서 2번 십자 왼쪽 팔(7)로 곧장: 문제없음
  assert.ok(brusselsCheck(s, { a: 1, b: 7, path: [] }));
  // 1번 십자 위 팔(0)에서 아래 팔(2)로 가며 십자 한가운데를 지나는 선
  assert.equal(brusselsCheck(s, { a: 0, b: 2, path: [160, 240] }), null);
  assert.equal(brusselsCheck(s, { a: 0, b: 0, path: [] }), null);
  const t = brussels.play(s, { a: 1, b: 7, path: [] });
  assert.equal(brusselsCheck(t, { a: 1, b: 3, path: [] }), null);
  // 이미 그은 선(가로)을 위아래로 가로지르는 선
  assert.equal(brusselsCheck(t, { a: 0, b: 6, path: [160, 200, 240, 300, 320, 300] }), null);
});

test('라플라스끼리 두면 끝까지 선을 긋고, 수순은 기보로 저장·복원된다', () => {
  let s = start();
  const sol = solve(brussels, s);
  const tree = new HistoryTree(brussels, s);
  let seed = 3;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (!brussels.outcome(s)) {
    const m = chooseMove(brussels, sol, s, rng) as { a: number; b: number; path: number[] };
    assert.ok(brussels.isLegal(s, m));
    tree.play(m);
    s = brussels.play(s, m);
  }
  assert.ok(brussels.outcome(s));
  assert.equal(s.n, 8);
  for (const a of s.arms) if (!a.used) assert.ok(armTip(a).every(Number.isFinite));
  const back = HistoryTree.fromRecord(brussels, start(), JSON.parse(JSON.stringify(tree.toRecord({ crosses: 2 }))));
  assert.ok(back);
  assert.equal(back!.dropped, 0);
  assert.equal(back!.tree.path().length, tree.path().length);
});

function scaled(s: BrusselsState, factor: number): BrusselsState {
  const scale = (v: number) => 240 + (v - 240) * factor;
  return { ...s,
    arms: s.arms.map((a) => ({ ...a, x: scale(a.x), y: scale(a.y), len: a.len * factor })),
    crosses: s.crosses.map(([x, y]) => [scale(x), scale(y)]),
    curves: s.curves.map((c) => c.map(scale)),
  };
}

test('1픽셀 미만의 틈에서도 사람의 선을 받고 새 십자를 빈 공간에 맞춰 줄인다', () => {
  const s = scaled(start(), 0.001);
  // 같은 십자의 이웃한 팔을 작게 둘러 잇는다. 새 팔의 한쪽은 실제로 좁은 영역 안에 놓인다.
  const old = { a: 0, b: 1, path: [160, 210, 190, 210, 190, 240].map((v) => 240 + (v - 240) * 0.001) };
  assert.equal(brusselsCheck(s, old), null);
  const m: BrusselsMove = { ...old, v: 3 };
  assert.ok(brussels.isLegal(s, m));
  const next = brussels.play(s, m);
  assert.ok(next.arms.at(-1)!.len > 0 && next.arms.at(-1)!.len < 0.1);
  assert.equal(next.arms.filter((a) => !a.used).length, 8);
});

function finelySampledArch(): number[] {
  const path: number[] = [];
  for (let y = 210; y >= 150; y -= 2) path.push(160, y);
  for (let x = 162; x <= 320; x += 2) path.push(x, 150);
  for (let y = 152; y <= 210; y += 2) path.push(320, y);
  return path;
}

test('꺾은선을 잘게 그려도 넓은 곳의 새 팔은 처음 팔과 같은 길이로 놓는다', () => {
  for (const path of [[160, 150, 320, 150], finelySampledArch()]) {
    const s = start(), m: BrusselsMove = { v: 3, a: 0, b: 4, path };
    assert.ok(brussels.isLegal(s, m));
    const next = brussels.play(s, m);
    assert.deepEqual(next.arms.slice(-2).map((a) => a.len), [ARM, ARM]);
    // 팔을 길게 놓을 수 있는, 위쪽 가로선의 가운데를 택한다.
    assert.equal(next.crosses.at(-1)![1], 150);
    assert.ok(Math.abs(next.crosses.at(-1)![0] - 240) <= 1);
    const tree = new HistoryTree(brussels, s);
    tree.play(m);
    const back = HistoryTree.fromRecord(brussels, s, JSON.parse(JSON.stringify(tree.toRecord({ crosses: 2 }))));
    assert.ok(back);
    assert.equal(back.dropped, 0);
    assert.deepEqual(back.tree.cursor.state, next);
  }
});

test('v2 기보는 팔을 길게 바꾸지 않고 원래의 짧은 팔과 위치로 복원한다', () => {
  const s = start(), m: BrusselsMove = { v: 2, a: 0, b: 4, path: finelySampledArch() };
  const tree = new HistoryTree(brussels, s);
  tree.play(m);
  const back = HistoryTree.fromRecord(brussels, s, JSON.parse(JSON.stringify(tree.toRecord({ crosses: 2 }))));
  assert.ok(back);
  assert.equal(back.dropped, 0);
  const restored = back.tree.cursor.state as BrusselsState;
  assert.deepEqual(restored.crosses.at(-1), [160, 215.25]);
  assert.deepEqual(restored.arms.slice(-2).map((a) => a.len), [0.825, 0.825]);
});

test('봇의 직각 경로를 부드럽게 이어도 합법성·팔 길이·기보 좌표가 유지된다', () => {
  const s = start(), original: BrusselsMove = { v: 3, a: 0, b: 4, path: [160, 150, 320, 150] };
  const saved = JSON.stringify(original);
  const rounded = smoothBrusselsMove(s, original);
  assert.notDeepEqual(rounded.path, original.path);
  assert.equal(JSON.stringify(original), saved);
  assert.ok(brussels.isLegal(s, rounded));
  const curve = fullPath(s, rounded);
  let maxTurn = 0;
  for (let i = 2; i + 3 < curve.length; i += 2) {
    const a = Math.atan2(curve[i + 1] - curve[i - 1], curve[i] - curve[i - 2]);
    const b = Math.atan2(curve[i + 3] - curve[i + 1], curve[i + 2] - curve[i]);
    const turn = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
    maxTurn = Math.max(maxTurn, turn);
  }
  assert.ok(maxTurn < Math.PI / 3, `모서리가 너무 날카로움: ${maxTurn}`);
  const next = brussels.play(s, rounded);
  assert.deepEqual(next.arms.slice(-2).map((a) => a.len), [ARM, ARM]);
  const tree = new HistoryTree(brussels, s);
  tree.play(rounded);
  const back = HistoryTree.fromRecord(brussels, s, JSON.parse(JSON.stringify(tree.toRecord({ crosses: 2 }))));
  assert.ok(back);
  assert.equal(back.dropped, 0);
  assert.deepEqual(back.tree.cursor.state, next);
});

test('새 기하에서도 교차·접촉·되짚기·잘못된 입력을 거부한다', () => {
  const s = start();
  const t = brussels.play(s, { v: 3, a: 1, b: 7, path: [] });
  for (const m of [
    { a: 0, b: 2, path: [160, 240] },
    { a: 0, b: 0, path: [] },
    { a: 0, b: 4, path: [160, 180, 160, 195, 320, 180] },
    { a: 0, b: 4, path: [160, NaN] },
    { a: 0, b: 4, path: [160] },
  ]) assert.equal(brussels.isLegal(s, { ...m, v: 3 }), false);
  assert.equal(brussels.isLegal(t, { v: 3, a: 1, b: 3, path: [] }), false);
  assert.equal(brussels.isLegal(t, { v: 3, a: 0, b: 6, path: [160, 200, 240, 300, 320, 300] }), false);
});

test('경계 경로 탐색은 좁은 판에서도 마지막 실제 수까지 이어지고 소수 좌표 기보도 복원한다', () => {
  for (const factor of [1, 0.01, 0.0001]) {
    const initial = scaled(start(), factor);
    const tree = new HistoryTree(brussels, initial);
    let s = initial;
    while (!brussels.outcome(s)) {
      const ms = brusselsBoundaryMoves(s);
      assert.ok(ms.length, `${factor}: ${s.n}수에서 중단`);
      const m = ms[ms.length - 1];
      assert.ok(brussels.isLegal(s, m));
      tree.play(m);
      s = brussels.play(s, m);
    }
    assert.equal(s.n, 8);
    const back = HistoryTree.fromRecord(brussels, initial, JSON.parse(JSON.stringify(tree.toRecord({ crosses: 2 }))));
    assert.ok(back);
    assert.equal(back.dropped, 0);
    assert.deepEqual(back.tree.path().at(-1)!.state, tree.path().at(-1)!.state);
  }
});

test('무작위 라플라스 대국은 실제로 8수를 두고 끝난다', () => {
  for (let game = 1; game <= 24; game++) {
    let s = start(), seed = game;
    while (!brussels.outcome(s)) {
      const ms = brussels.moves(s);
      assert.ok(ms.length, `seed ${game}, ${s.n}수에서 중단`);
      seed = (seed * 16807) % 2147483647;
      const m = ms[Math.floor(seed / 2147483647 * ms.length)];
      assert.ok(brussels.isLegal(s, m));
      s = brussels.play(s, m);
    }
    assert.equal(s.n, 8);
    assert.deepEqual(brussels.outcome(s), { winner: 1 });
  }
});

test('기존 구현이 7수에서 막힌 seed 114 기보를 그대로 복원하고 마지막 선을 실제로 긋는다', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/brussels-blocked.json', import.meta.url), 'utf8'));
  let s = start();
  const tree = new HistoryTree(brussels, s);
  for (const m of fixture.moves) {
    assert.ok(brussels.isLegal(s, m));
    tree.play(m);
    s = brussels.play(s, m);
  }
  assert.deepEqual(s, fixture.state);
  assert.equal(s.n, 7);
  assert.equal(brussels.outcome(s), null);
  // 원래의 고정 간격·격자 탐색에서는 수를 하나도 찾지 못했던 판이다.
  const ms = brussels.moves(s);
  assert.ok(ms.length);
  const m = ms[0];
  assert.equal(m.v, 3);
  assert.ok(brussels.isLegal(s, m));
  tree.play(m);
  s = brussels.play(s, m);
  assert.equal(s.n, 8);
  assert.deepEqual(brussels.outcome(s), { winner: 1 });
  const back = HistoryTree.fromRecord(brussels, start(), JSON.parse(JSON.stringify(tree.toRecord({ crosses: 2 }))));
  assert.ok(back);
  assert.equal(back.dropped, 0);
  assert.deepEqual(back.tree.cursor.state, s);
});
