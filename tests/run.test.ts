import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardText } from '../src/content/ko/run';
import { getFamily } from '../src/families/registry';
import { boards, bonusBoards, groupOf, kindOf, type Board } from '../src/run/boards';
import { drawBoard, drawFloors, spareBoard } from '../src/run/floors';
import { relicIds, drawStock, relicOf, type RelicId } from '../src/run/relics';
import { BONUS_ODDS, FIRST_FLOOR, LAST_FLOOR, MIRROR_RATE, RUN_BOARDS, RUN_FAIL_COST, RUN_KINDS, RUN_SLOTS, RUN_SOUL_MAX, RUN_SOUL_START, RUN_WIN_REWARD, floorPlans } from '../src/run/rules';
import { boardKey, run, type Place } from '../src/run/run';
import { parsePlace, placeHash, placeNumber, runLevel } from '../src/run/session';
import { solve } from '../src/solver/retrograde';

const winner = (b: { family: string; params: unknown }) => {
  const family = getFamily(b.family), start = family.init(b.params);
  return solve(family, start).value(start).winner;
};
const hiddenKeys = new Set(bonusBoards.map(boardKey));
const hidden = (b: { family: string; params: unknown }) => hiddenKeys.has(boardKey(b));
const winSet = (set: number) => { for (let room = 0; room < 3; room++) run.win({ set, room }); };

test('런의 판: 모두 승부가 나고 규칙 글이 있으며, 겹치는 판이 없다', () => {
  const all = [...boards, ...bonusBoards];
  assert.equal(new Set(all.map(boardKey)).size, all.length);
  for (const b of all) {
    assert.ok([0, 1].includes(winner(b) as number), boardKey(b));
    assert.ok(boardText(b).rules.length > 0);
  }
  for (const b of boards) {
    assert.ok(b.difficulty >= 1 && b.difficulty <= 10);
  }
});

test('런의 판: 이기는 쪽을 먼저 정하고, 난이도가 가까운 것 가운데서 뽑는다', () => {
  assert.equal(winner(drawBoard(boards, 5, undefined, () => 0)!), 0);
  assert.equal(winner(drawBoard(boards, 5, undefined, () => 0.99)!), 1);
  for (let i = 0; i < 50; i++) assert.ok(Math.abs(drawBoard(boards, 5)!.difficulty - 5) <= 1);
});

test('런의 판: 층마다 정한 수만큼 나오고, 한 런에 같은 판이 없고, 한 세트에 같은 게임이 없고, 관문이 가장 어렵다', () => {
  const rating = new Map(boards.map((b) => [boardKey(b), b.difficulty]));
  for (let i = 0; i < 200; i++) {
    const floors = drawFloors();
    assert.deepEqual(floors.map((f) => f.sets.length), floorPlans.map((p) => p.setCount));
    const all = floors.flatMap((f) => [...f.sets.flat(), f.gate]);
    assert.equal(new Set(all.map(boardKey)).size, 25);
    for (const f of floors) for (const b of f.sets.flat()) if (!hidden(b)) assert.ok(rating.get(boardKey(b))! <= rating.get(boardKey(f.gate))!);
    for (const set of floors.flatMap((f) => f.sets)) {
      assert.equal(set.length, 3);
      assert.equal(new Set(set.map(kindOf)).size, 3);
      const d = set.filter((b) => !hidden(b)).map((b) => rating.get(boardKey(b))!);
      assert.deepEqual(d, [...d].sort((a, b) => a - b));
    }
  }
});

test('런의 판: 열 가지 게임만 나오고, 모두 2층까지 쉬운 판으로 처음 나오며, 아래층에서는 더 어려운 판으로만 나온다', () => {
  assert.equal(floorPlans.slice(0, 2).reduce((n, p) => n + p.setCount * p.set.length, 1), RUN_KINDS);
  const rating = new Map(boards.map((b) => [boardKey(b), b.difficulty])), ever = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const floors = drawFloors(), seen = new Map<string, number>(), times = new Map<string, number>();
    floors.forEach((f, n) => {
      const here = [...f.sets.flat(), f.gate].filter((b) => !hidden(b)).map((b) => ({ key: boardKey(b), kind: kindOf(b), d: rating.get(boardKey(b))! }));
      for (const { key, kind, d } of here) {
        assert.ok(n < (LAST_FLOOR[key] ?? LAST_FLOOR[kind] ?? Infinity) && n + 1 >= (FIRST_FLOOR[kind] ?? 1), `${key}: ${n + 1}층에 나왔다`);
        assert.ok(n < 2 || seen.has(kind), `${kind}: ${n + 1}층에서 처음 나왔다`);
        if (seen.has(kind)) assert.ok(d > seen.get(kind)!);
        else assert.ok(d <= 6.5, `${kind}: 처음부터 ${d}`);
      }
      for (const { kind, d } of here) { seen.set(kind, Math.max(seen.get(kind) ?? 0, d)); times.set(kind, (times.get(kind) ?? 0) + 1); }
    });
    assert.equal(times.size, RUN_KINDS);
    assert.equal(new Set([...times.keys()].map(groupOf)).size, RUN_KINDS);
    assert.ok(Math.max(...times.values()) <= 6, JSON.stringify([...times]));
    for (const kind of times.keys()) ever.add(kind);
  }
  assert.deepEqual(ever, new Set(boards.map(kindOf)));
});

test('런의 판: 정사각형 초콜릿은 1층에만, 두 칸 뒤집기는 2층부터 나오고, 교체 부품으로도 어기지 않는다', () => {
  const square = (b: Board) => b.family === 'chomp' && (b.params as { rows: number; cols: number }).rows === (b.params as { cols: number }).cols;
  const seen = { square: 0, pair: 0 };
  for (let i = 0; i < 200; i++) {
    const floors = drawFloors();
    floors.forEach((f, n) => {
      for (const old of [...f.sets.flat(), f.gate]) for (const b of [old, spareBoard(floors, n, old)]) {
        if (!b) continue;
        if (square(b)) { seen.square++; assert.equal(n, 0, `${boardKey(b)}: ${n + 1}층`); }
        if (kindOf(b) === 'flips-pair') { seen.pair++; assert.ok(n > 0, `${boardKey(b)}: 1층`); }
      }
    });
  }
  assert.ok(seen.square && seen.pair);
});

test('숨은 보너스: 런마다 0~2개가 정한 층의 세트에만 섞이고, 한 층에 하나이며, 보통 게임과 겹치지 않는다', () => {
  const kinds = new Set(boards.map(kindOf)), counts = [0, 0, 0], wins = [0, 0], rooms = new Set<number>(), N = 1000;
  for (const b of bonusBoards) assert.ok(!kinds.has(kindOf(b)));
  for (let i = 0; i < N; i++) {
    const found = drawFloors().flatMap((f, n) => {
      assert.ok(!hidden(f.gate));
      const here = f.sets.flatMap((set) => set.flatMap((b, room) => (hidden(b) ? [{ b, room }] : [])));
      assert.ok(here.length <= (floorPlans[n].bonus ? 1 : 0));
      return here;
    });
    counts[found.length]++;
    assert.equal(new Set(found.map(({ b }) => b.family)).size, found.length);
    for (const { b, room } of found) { wins[winner(b) as number]++; rooms.add(room); }
  }
  BONUS_ODDS.forEach((odds, n) => assert.ok(Math.abs(counts[n] / N - odds) < 0.07, counts.join()));
  assert.ok(Math.abs(wins[0] / (wins[0] + wins[1]) - 0.5) < 0.08, wins.join());
  assert.equal(rooms.size, 3);
});

test('런: 세트의 판은 차례로 열리고, 세트 하나를 끝내면 관문이 열리며, 관문을 이기면 아래층으로 간다', () => {
  run.reset(); run.current();
  const at = (set: number, room: number): Place => ({ set, room });
  assert.deepEqual([0, 1, 2].map((r) => run.state(at(0, r))), ['open', 'locked', 'locked']);
  assert.equal(run.state('gate'), 'locked');
  assert.equal(run.win('gate'), 0);
  assert.equal(run.current().floor, 0);
  run.win(at(0, 0));
  assert.deepEqual([0, 1, 2].map((r) => run.state(at(0, r))), ['won', 'open', 'locked']);
  run.win(at(0, 0)); // 이긴 판은 다시 세지 않는다
  assert.equal(run.wins(), 1);
  run.win(at(0, 1)); run.win(at(0, 2));
  assert.equal(run.state('gate'), 'open');
  run.win('gate');
  assert.equal(run.current().floor, 1);
  assert.deepEqual(run.current().done, [0, 0]);
  assert.equal(run.state('gate'), 'locked');
  winSet(1); // 어느 세트든 하나면 된다
  assert.equal(run.state('gate'), 'open');
  assert.equal(run.state(at(0, 0)), 'open'); // 남은 세트도 계속 풀 수 있다
});

test('런: 층마다 세트 하나와 관문만 이기면 16판에 끝난다', () => {
  run.reset(); run.current();
  while (run.active()) { winSet(0); run.win('gate'); }
  assert.equal(run.wins(), 16);
  assert.equal(run.current().floor, 0);
  assert.equal(run.wins(), 0);
});

test('런: 영혼은 10에서 시작해 지면 3을 잃고, 네 번 지면 새 런이 첫 층에서 시작한다', () => {
  run.reset();
  assert.equal(run.active(), false);
  run.current();
  assert.equal(run.soul(), 10);
  const board = run.board({ set: 0, room: 0 });
  for (const left of [7, 4, 1]) {
    assert.equal(run.failEnds('gate'), false);
    assert.equal(run.fail('gate'), RUN_FAIL_COST);
    assert.equal(run.soul(), left);
  }
  assert.equal(run.board({ set: 0, room: 0 }), board);
  assert.equal(run.failEnds('gate'), true);
  assert.equal(run.fail('gate'), 1);
  assert.equal(run.active(), false);
  assert.deepEqual([run.current().floor, run.soul()], [0, RUN_SOUL_START]);
});

test('런: 세트든 관문이든 이기면 같은 보상을 받고 10을 넘지 않는다. 마지막 영혼은 연습에 낼 수 없다', () => {
  run.reset(); run.current();
  assert.equal(run.win({ set: 0, room: 0 }), 0);
  assert.equal(run.soul(), RUN_SOUL_MAX);
  while (run.canSpar('gate')) run.paySpar('gate');
  assert.equal(run.soul(), 1);
  assert.equal(run.paySpar('gate'), false);
  for (const at of [{ set: 0, room: 1 }, { set: 0, room: 2 }, 'gate', { set: 1, room: 0 }] as Place[]) assert.equal(run.win(at), RUN_WIN_REWARD);
  assert.equal(run.soul(), 1 + 4 * RUN_WIN_REWARD);
});

test('런의 주소와 번호: 열린 판만 열리고, 세트 순서대로 이어 세어 관문이 마지막이다', () => {
  run.reset(); run.current();
  for (const at of ['gate', { set: 1, room: 2 }] as Place[]) assert.deepEqual(parsePlace(placeHash(at)), at);
  assert.equal(parsePlace('run'), null);
  assert.ok(runLevel({ set: 0, room: 0 }));
  for (const at of [{ set: 0, room: 1 }, { set: 5, room: 0 }, 'gate'] as Place[]) assert.equal(runLevel(at), null);
  winSet(0); run.win('gate');
  assert.deepEqual(placeNumber({ set: 1, room: 0 }), { index: 4, count: 7 });
  assert.equal(runLevel({ set: 1, room: 0 })!.session.number, '2-4');
  assert.deepEqual(placeNumber('gate'), { index: 7, count: 7 });
});

test('런의 깊이: 가장 많이 나아간 세트를 따라 판마다 고르게 깊어지고, 다른 세트를 풀어도 얕아지지 않는다', () => {
  run.reset(); run.current();
  assert.equal(run.depth(), 0);
  const seen = [run.depth()];
  while (run.active()) {
    for (let room = 0; room < 3; room++) { run.win({ set: 0, room }); seen.push(run.depth()); }
    const deepest = run.depth();
    if (run.state({ set: 1, room: 0 }) === 'open' && run.current().done.length > 1) { run.win({ set: 1, room: 0 }); assert.equal(run.depth(), deepest); }
    run.win('gate');
    if (run.active()) seen.push(run.depth());
  }
  assert.deepEqual(seen.map((d) => Math.round(d * 15)), Array.from({ length: 16 }, (_, i) => i));
});

/** 물건을 지닌 새 런 */
const withRelics = (...ids: RelicId[]) => { run.reset(); const r = run.current(); r.items = ids.map((id) => ({ id, left: relicOf(id).uses })); return r; };
const first: Place = { set: 0, room: 0 }, second: Place = { set: 0, room: 1 };

test('가게: 서로 다른 물건 셋을 놓고, 값을 받고, 마지막 영혼으로는 팔지 않고, 여섯 칸까지만 판다', () => {
  const r = withRelics();
  assert.equal(new Set(r.shop.stock.filter(Boolean)).size, 3);
  r.shop.stock = ['fuse', 'practiceSlip', 'looseScrew'];
  const id = r.shop.stock[2]!;
  assert.equal(run.buy(2), true);
  assert.equal(run.soul(), RUN_SOUL_START - relicOf(id).price);
  assert.equal(run.cannotBuy(2), 'sold');
  r.soul = 1; assert.equal(run.cannotBuy(0), 'poor'); assert.equal(run.buy(0), false);
  r.soul = 2; assert.equal(run.buy(0), true); assert.equal(run.soul(), 1);
  r.soul = 9; r.items = Array.from({ length: RUN_SLOTS }, () => ({ id: 'fuse' as const, left: 1 }));
  assert.equal(run.cannotBuy(1), 'full');
});

test('가게: 리롤의 값은 늘 같고 마지막 영혼은 낼 수 없으며, 지닌 물건은 나오지 않는다', () => {
  const r = withRelics('spareTank', 'redBulb');
  for (const cost of [1, 1, 1, 1]) { const before = run.soul(), shown = r.shop.stock; assert.equal(run.rerollCost(), cost); assert.equal(run.reroll(), true); assert.equal(run.soul(), before - cost); for (const id of r.shop.stock) assert.ok(id && !shown.includes(id) && id !== 'spareTank' && id !== 'redBulb'); }
  r.soul = 1; assert.equal(run.canReroll(), false); assert.equal(run.reroll(), false); r.soul = 5;
  winSet(0); run.win('gate');
  assert.equal(run.rerollCost(), 1);
  withRelics('idleLever'); assert.equal(run.rerollCost(), 0); run.reroll(); assert.equal(run.soul(), RUN_SOUL_START); assert.equal(run.rerollCost(), 1);
});

test('물건: 무엇이든 1에 되팔고, 탱크를 팔면 넘친 영혼은 사라진다', () => {
  const r = withRelics('looseScrew', 'fuse', 'spareTank');
  r.soul = 4; run.drop(0); assert.equal(run.soul(), 5); run.drop(0); assert.equal(run.soul(), 6);
  r.soul = 13; run.drop(0); assert.equal(run.soul(), RUN_SOUL_MAX); assert.equal(run.items().length, 0);
});

test('물건: 연습을 공짜로 하는 것은 톱니, 볼트, 전표 차례로 쓴다', () => {
  withRelics('practiceSlip', 'idleGear', 'looseScrew');
  run.paySpar(first); run.wonSpar(first); run.paySpar(first); assert.equal(run.items()[0].left, 2);
  run.paySpar(first); assert.equal(run.items()[0].left, 1);
  run.paySpar(second); assert.equal(run.items()[0].left, 1); // 판마다 첫 연습
  run.paySpar(first); assert.equal(run.items().length, 2);
  assert.equal(run.soul(), RUN_SOUL_START); assert.equal(run.sparCost(first), 1);
  run.paySpar(first); assert.equal(run.soul(), RUN_SOUL_START - 1);
  const r = withRelics('idleGear'); r.soul = 1; assert.equal(run.canSpar(first), true); run.paySpar(first); assert.equal(run.canSpar(first), false);
});

test('물건: 안전핀은 연습하지 않은 판에서 한 번, 퓨즈는 그다음에 영혼을 지킨다', () => {
  const r = withRelics('fuse', 'safetyPin');
  r.soul = 1; assert.equal(run.failEnds(first), false); assert.equal(run.fail(first), 0); assert.equal(run.items().length, 2);
  r.soul = 8; assert.equal(run.fail(first), 1); assert.equal(run.items().length, 1);
  assert.equal(run.fail(first), RUN_FAIL_COST);
  run.paySpar(second); assert.equal(run.fail(second), RUN_FAIL_COST);
});

test('물건: 빨간 전구, 보조 탱크, 깔때기', () => {
  let r = withRelics('redBulb'); r.soul = 3; assert.equal(run.win(first), RUN_WIN_REWARD * 2); assert.equal(run.win(second), RUN_WIN_REWARD);
  r = withRelics('spareTank'); r.soul = 12; assert.equal(run.win(first), 1); assert.equal(run.soul(), 13);
  r = withRelics('funnel'); r.soul = 9; assert.equal(run.win(first), 1); assert.equal(run.spill(), 1);
  r.shop.stock[0] = 'fuse'; r.soul = 1; assert.equal(run.buy(0), true); assert.equal(run.soul(), 1); assert.equal(run.spill(), 0);
});

test('상점의 드럼: 층마다 처음 열 때만 혼자 돌고, 리롤한 뒤에는 새로 돌지 않는다', () => {
  withRelics();
  assert.equal(run.shopIsNew(), true);
  run.seeShop(); assert.equal(run.shopIsNew(), false);
  run.current().soul = 9; assert.equal(run.reroll(), true); assert.equal(run.shopIsNew(), false);
  for (let room = 0; room < 3; room++) run.win({ set: 0, room });
  run.win('gate');
  assert.equal(run.shopIsNew(), true);
});

test('물건: 저항은 질 때 영혼을 1 덜 잃게 하고, 퓨즈와 겹쳐도 1은 잃는다', () => {
  let r = withRelics('resistor'); assert.equal(run.fail(first), RUN_FAIL_COST - 1); assert.equal(run.fail(first), RUN_FAIL_COST - 1); assert.equal(run.items().length, 1);
  r.soul = 3; assert.equal(run.failEnds(first), false); r.soul = 2; assert.equal(run.failEnds(first), true);
  r = withRelics('resistor', 'fuse'); assert.equal(run.fail(first), 1); assert.equal(run.items().length, 1);
  withRelics('resistor', 'safetyPin'); assert.equal(run.fail(first), 0);
});

test('가게: 싼 부품과 비싼 물건을 가리지 않고, 어느 자리에든 고르게 나온다', () => {
  const seen = [0, 1, 2].map(() => new Map<RelicId, number>()), times = 6000;
  for (let i = 0; i < times; i++) { const stock = drawStock(3, []); assert.equal(new Set(stock).size, 3); stock.forEach((id, slot) => seen[slot].set(id!, (seen[slot].get(id!) ?? 0) + 1)); }
  const alone = relicIds.filter((id) => !relicOf(id).needs);
  for (const slot of seen) for (const id of relicIds) assert.ok(Math.abs((slot.get(id) ?? 0) / times - (alone.includes(id) ? 1 / alone.length : 0)) < .025, id);
  // 비싼 물건을 여섯 칸 가득 지녀도 셋이 나온다
  const owned = relicIds.filter((id) => relicOf(id).kind === 'rare').slice(0, RUN_SLOTS), stock = drawStock(3, owned, drawStock(3, owned));
  assert.ok(stock.every((id) => id && !owned.includes(id)));
});

test('물건: 동전 반환구는 새로고침할 때마다 연습 하나를 쌓고, 전표보다 먼저 쓰며, 팔면 사라진다', () => {
  const r = withRelics('slipPrinter', 'practiceSlip', 'idleLever');
  run.reroll(); assert.equal(run.soul(), RUN_SOUL_START); assert.equal(run.refund(), 1); // 공짜 새로고침에서도 나온다
  run.reroll(); assert.equal(run.refund(), 2);
  assert.equal(run.sparCost(first), 0); run.paySpar(first); assert.equal(run.refund(), 1); assert.equal(r.items[1].left, 2);
  run.drop(0); assert.equal(run.refund(), 0); run.paySpar(first); assert.equal(run.items()[0].left, 1);
  withRelics(); run.reroll(); assert.equal(run.refund(), 0);
});

test('물건: 짝이 있어야 쓸모 있는 것은 짝을 지녔을 때만 진열한다', () => {
  const shown = (...owned: RelicId[]) => { const out = new Set<RelicId | null>(); for (let i = 0; i < 400; i++) for (const id of drawStock(3, owned)) out.add(id); return out; };
  const bare = shown('fuse'), sprung = shown('mainspring'), punched = shown('punchCard');
  for (const id of ['doubleSpring', 'longSpring', 'pilotLamp'] as RelicId[]) { assert.ok(!bare.has(id)); assert.ok(sprung.has(id)); assert.equal(punched.has(id), id !== 'doubleSpring'); }
});

test('무르기: 태엽은 층마다 한 번이고, 겹태엽이 하나를 더하며, 도전 한 번에 세 번까지다', () => {
  const r = withRelics('mainspring', 'springBit', 'springBit', 'springBit');
  run.dare(first); assert.equal(run.spend('mainspring', first), true); assert.equal(run.spend('mainspring', first), false);
  assert.equal(run.spend('springBit', first), true); assert.equal(run.spend('springBit', first), true); assert.equal(run.undosLeft(), 0);
  assert.equal(run.spend('springBit', first), false); assert.equal(run.items().length, 2);
  run.dare(second); assert.equal(run.charges('mainspring', second), 0); assert.equal(run.spend('springBit', second), true);
  r.items.push({ id: 'doubleSpring' }); assert.equal(run.charges('mainspring', second), 1); assert.equal(run.undosLeft(), 3);
  winSet(0); run.win('gate'); assert.equal(run.charges('mainspring', first), 2);
});

test('무르기: 천공 카드, 계수기, 역회전 톱니', () => {
  let r = withRelics('punchCard', 'reverseGear');
  run.dare(first); assert.equal(run.charges('punchCard', first), 0); assert.equal(run.charges('reverseGear', first), 1);
  run.wonSpar(first); run.dare(first); assert.equal(run.charges('reverseGear', first), 0); // 다른 무르기를 먼저 쓴다
  assert.equal(run.spend('punchCard', first), true); assert.equal(run.charges('punchCard', first), 0);
  assert.equal(run.spend('reverseGear', first), true); assert.equal(run.soul(), RUN_SOUL_START - 1); assert.equal(run.charges('reverseGear', first), 0);
  run.dare(first); assert.equal(run.charges('punchCard', first), 1);
  r.soul = 1; r.items.shift(); assert.equal(run.charges('reverseGear', first), 0);
  r = withRelics('tally'); run.win(first); assert.equal(run.tally(), 1); run.paySpar(second); run.win(second); assert.equal(run.tally(), 1);
  r.tally = 3; run.win({ set: 0, room: 2 }); assert.equal(run.tally(), 3);
  assert.equal(run.spend('tally', 'gate'), true); assert.equal(run.tally(), 2); run.drop(0); assert.equal(run.tally(), 0);
});

test('직접 쓰는 물건: 층마다, 판마다, 한 번만', () => {
  let r = withRelics('mockCircuit', 'bookmark', 'clutch', 'coin', 'crank', 'forecast');
  assert.equal(run.spend('mockCircuit', first), true); assert.equal(run.spend('mockCircuit', second), true); assert.equal(run.spend('mockCircuit', first), false);
  for (const id of ['bookmark', 'clutch', 'forecast'] as RelicId[]) { run.startRound(); assert.equal(run.spend(id, first), true); assert.equal(run.spend(id, first), false); run.startRound(); assert.equal(run.charges(id, first), 1); }
  assert.equal(run.spend('coin', first), true); assert.equal(run.owns('coin'), false); assert.equal(run.spend('crank', first), true); assert.equal(run.items().length, 4);
  r = withRelics('coin'); assert.equal(run.charges('coin', 'gate'), 1); r.floor = 3; assert.equal(run.charges('coin', 'gate'), 1); // 마지막 관문에서도 쓴다
  withRelics('coin', 'coinReturn'); run.startRound(); assert.equal(run.spend('coin', first), true); assert.equal(run.owns('coin'), true); // 반환구가 있으면 남는다
  assert.equal(run.spend('coin', first), false); run.startRound(); assert.equal(run.charges('coin', first), 1); // 도전마다 한 번
  r = withRelics('capacitor'); r.soul = 3; run.win(first); assert.equal(run.soul(), 3 + RUN_WIN_REWARD); run.wonSpar(second); run.win(second); assert.equal(run.soul(), 4 + RUN_WIN_REWARD * 2);
});

test('교체 부품: 도전하지 않은 판을 난이도가 비슷한 다른 게임으로 바꾸고, 층마다 한 번이다', () => {
  for (let i = 0; i < 12; i++) {
    const r = withRelics('spareParts'), at: Place = i % 3 === 2 ? 'gate' : { set: 0, room: i % 3 }, old = run.board(at)!;
    assert.equal(run.swapBoard(at), true);
    const now = run.board(at)!, rate = (b: Board) => boards.find((x) => boardKey(x) === boardKey(b))!.difficulty;
    assert.notEqual(kindOf(now), kindOf(old)); assert.ok(Math.abs(rate(now) - rate(old)) <= 1.5);
    assert.equal(r.floors.flatMap((f) => [...f.sets.flat(), f.gate]).filter((b) => boardKey(b) === boardKey(now)).length, 1);
    assert.equal(run.swapBoard(at), false);
  }
  withRelics('spareParts'); run.dare(first); assert.equal(run.swapBoard(first), false); assert.equal(run.charges('spareParts', second), 1);
});

test('런의 배경: 사진을 섞는 수는 런마다 새로 정하고 저장한다', () => {
  const seen = new Set<number>();
  for (let i = 0; i < 20; i++) { run.reset(); const n = run.current().scenery; assert.ok(Number.isInteger(n) && n >= 1 && n <= 9972); assert.equal(run.current().scenery, n); seen.add(n); }
  assert.ok(seen.size > 10);
});

test('거울의 상점: 런이 끝나면 이긴 판의 수로 세 배 값에 사고, 산 것만 다음 런에 지닌다', () => {
  run.reset(); let r = run.current();
  assert.equal(run.mirror.truth(), 0); assert.deepEqual(run.mirror.stock(), []); // 런이 끝나기 전에는 없다
  winSet(0); r.wins = 20; r.soul = 1; r.items.push({ id: 'resistor' }); run.fail('gate');
  assert.equal(run.mirror.truth(), 20); assert.equal(run.mirror.stock().length, 3);
  const stock = run.mirror.stock();
  stock.splice(0, 3, 'practiceSlip', 'safetyPin', 'coin');
  assert.equal(run.mirror.price('safetyPin'), 15);
  assert.equal(run.mirror.cannotBuy(2), 'poor'); assert.equal(run.mirror.buy(2), false);
  assert.equal(run.mirror.buy(1), true); assert.equal(run.mirror.buy(0), true); assert.equal(run.mirror.truth(), 2); assert.equal(run.mirror.cannotBuy(0), 'sold');
  assert.equal(run.mirror.reroll(), true); assert.equal(run.mirror.reroll(), true); assert.equal(run.mirror.reroll(), false); // 마지막 진리까지 쓸 수 있다
  assert.ok(!run.mirror.stock().includes('safetyPin'));
  r = run.current();
  assert.deepEqual(r.items, [{ id: 'safetyPin' }, { id: 'practiceSlip', left: 2 }]); assert.equal(r.wins, 0); assert.equal(r.soul, RUN_SOUL_START); assert.ok(!r.shop.stock.includes('safetyPin'));
  // 그다음 런까지 이어지지는 않는다
  r.soul = 1; run.fail(first); run.fail(first); assert.equal(run.mirror.truth(), 0); assert.deepEqual(run.current().items, []);
});

test('거울의 상점: 지닐 수 있는 만큼만 사고, 진리를 다 모아도 살 수 없는 것은 내놓지 않는다', () => {
  run.reset(); let r = run.current(); r.wins = 25; r.soul = 1; run.fail(first);
  for (let i = 0; i < RUN_SLOTS; i++) { run.mirror.stock()[0] = 'fuse'; assert.equal(run.mirror.buy(0), true); }
  run.mirror.stock()[0] = 'fuse'; assert.equal(run.mirror.cannotBuy(0), 'full');
  for (let i = 0; i < 400; i++) for (const id of drawStock(3, ['coin'], [], Math.random, RUN_BOARDS / MIRROR_RATE)) assert.ok(id && relicOf(id).price * MIRROR_RATE <= RUN_BOARDS, String(id));
  run.reset();
});
