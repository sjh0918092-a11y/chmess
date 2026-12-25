import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { boneTone, inkBone, type BoneLook } from '../src/ui/boneDots';

const LIGHT = [216, 230, 173] as const, INK = [17, 25, 14] as const;
/** 왼쪽은 밝고 오른쪽은 그늘진 20×20 뼈(둘레 2칸은 투명)에서 밝은 점의 비율 */
function lit(look: BoneLook): number {
  const w = 24, data = new Uint8ClampedArray(w * w * 4);
  for (let y = 2; y < 22; y++) for (let x = 2; x < 22; x++) data.set(x < 12 ? [250, 250, 250, 255] : [4, 4, 4, 255], (y * w + x) * 4);
  inkBone(data, w, look, LIGHT, INK);
  let on = 0;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, inside = x >= 2 && x < 22 && y >= 2 && y < 22;
    if (!inside) { equal(data[i + 3], 0); continue; }
    if (data[i + 3] && data[i] === LIGHT[0]) on++;
    if (x === 2 || y === 21) ok(data[i] === INK[0]); // 윤곽은 늘 어둡다
  }
  return on / 400;
}

test('뼈 점무늬 — 두 색 판의 검은 뼈와 흰 뼈는 밝기가 크게 다르다', () => {
  ok(lit('white') > 0.7);
  ok(lit('black') < 0.15);
  ok(lit('plain') > lit('black') && lit('plain') < lit('white'));
  equal(lit('ghost'), 0);
  equal(boneTone(0, 'black'), 0);
});
