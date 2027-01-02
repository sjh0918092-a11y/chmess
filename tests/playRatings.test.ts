import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

let store = new Map<string, string>(), failWrites = false;
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { if (failWrites) throw new Error('QuotaExceededError'); store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
};
const { playRatings } = await import('../src/store/playRatings');
const { ratedPlace } = await import('../src/run/session');
const { run } = await import('../src/run/run');
const { floorPlans } = await import('../src/run/rules');
beforeEach(() => { store = new Map(); failWrites = false; run.reset(); });

test('난이도 매기기: 같은 층의 같은 판은 갈아 끼우고, 다른 판은 쌓이며, 런을 지워도 남는다', () => {
  const a = ratedPlace({ set: 0, room: 0 })!, b = ratedPlace('gate')!;
  assert.ok(playRatings.rate(a, -5) && playRatings.rate(b, 2) && playRatings.rate(a, 3));
  run.reset();
  assert.deepEqual(playRatings.list().map((r) => [r.board, r.score]), [[b.board, 2], [a.board, 3]]);
  assert.equal(playRatings.find({ ...a, floor: 2 }), undefined);
  playRatings.rate({ ...a, floor: 2 }, 0);
  assert.equal(playRatings.list().length, 3);
});

test('난이도 매기기: 층, 자리, 게임, 난이도가 JSON에 함께 적힌다', () => {
  const at = ratedPlace({ set: 0, room: 1 })!;
  playRatings.rate(at, -4);
  const { ratings, fields } = JSON.parse(playRatings.json());
  assert.equal(ratings.length, 1);
  assert.deepEqual({ ...ratings[0], ratedAt: '' }, { ...at, score: -4, ratedAt: '' });
  assert.deepEqual([at.floor, at.place, at.target], [1, { set: 1, room: 2 }, floorPlans[0].set[1]]);
  assert.ok(at.game && at.difficulty! >= 1 && fields.score);
  assert.equal(ratedPlace('gate')!.target, floorPlans[0].gate);
});

test('난이도 매기기: 저장하지 못하면 알리고, 깨진 값은 빈 목록으로 본다', () => {
  const at = ratedPlace('gate')!;
  failWrites = true;
  assert.equal(playRatings.rate(at, 1), false);
  failWrites = false;
  store.set('chmess.play-ratings.v1', '{깨짐');
  assert.deepEqual(playRatings.list(), []);
});
