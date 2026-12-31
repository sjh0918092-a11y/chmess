import assert from 'node:assert/strict';
import { test } from 'node:test';

const store = new Map<string, string>([['chmess-volume-v1', '{"music":99,"effects":"x"}']]);
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v); },
};
const { volume, volumeGain } = await import('../src/store/volume');

test('볼륨은 이상한 저장값이면 10으로 시작하고, 0~10으로 제한해 저장한다', () => {
  assert.equal(volume.get('music'), 10);
  assert.equal(volume.get('effects'), 10);
  volume.set('music', -3);
  volume.set('effects', 7);
  assert.equal(volume.get('music'), 0);
  assert.deepEqual(JSON.parse(store.get('chmess-volume-v1')!), { music: 0, effects: 7 });
});

test('10은 원래 음량, 0은 무음', () => {
  assert.equal(volumeGain(10), 1);
  assert.equal(volumeGain(0), 0);
});
