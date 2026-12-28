import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { crown, crownBand, pinionBehind } from '../src/ui/machine/crown';
import { WHEEL_TEETH, placeDrive, shaftAngle, wheelAngle, type Side } from '../src/ui/machine/drive';
import { BEARING } from '../src/ui/machine/shapes';

test('철판 장치 — 철판이 어디서 끝나든 받침, 피니언, 크라운 톱니가 그 밖에 놓이고, 피니언은 톱니의 이를 다 덮는다', () => {
  for (const side of [-1, 1] as Side[]) for (const edge of [3.76, 3.9, 4.8, 4.95]) {
    const d = placeDrive(side, side * edge), out = (x: number) => x * side - edge, pinion = d.pinion.map(out).sort((a, b) => a - b), { inner, outer } = crownBand(d.teeth);
    ok(out(d.bearing) - BEARING > 0 && out(d.bearing) + BEARING < pinion[0]);
    ok(pinion[0] < out(d.wheel) - outer && Math.abs(pinion[1] - (out(d.wheel) - inner)) < 1e-9);
  }
});

test('철판 장치 — 크라운 톱니와 피니언은 도는 내내 겹치지 않고, 어느 쪽으로 돌려도 바로 이가 닿는다', () => {
  equal(shaftAngle(1) - shaftAngle(0), Math.PI);
  for (const side of [-1, 1] as Side[]) {
    const teeth = WHEEL_TEETH[side], surface = crown(teeth), { pitch, inner, outer } = crownBand(teeth);
    /** 톱니만 nudge만큼 더 돌렸을 때 이가 피니언 속으로 가장 깊이 들어간 깊이. 음수면 떨어져 있다 */
    const depth = (tab: number, nudge: number) => {
      let deepest = -Infinity;
      for (let r = inner; r <= outer; r += (outer - inner) / 6) for (let y = -.4; y <= .4; y += .004) {
        const at = Math.asin(y / r); // 톱니의 가운데에서 피니언 쪽을 본 각도. 오른쪽 장치는 반 바퀴 돌려 본다
        if (r * Math.cos(at) < inner) continue;
        const angle = side < 0 ? at : Math.PI - at;
        deepest = Math.max(deepest, surface(r, angle - wheelAngle({ side, teeth }, tab) - nudge) - pinionBehind(y, shaftAngle(tab)));
      }
      return deepest;
    };
    for (let i = 0; i < 24; i++) {
      const tab = -.03 + i * .0437;
      ok(depth(tab, 0) < .002, `겹침 ${side} ${tab}: ${depth(tab, 0)}`);
      for (const way of [-1, 1]) ok(depth(tab, way * .008 / pitch) > .002, `헛돎 ${side} ${tab} ${way}: ${depth(tab, way * .008 / pitch)}`);
    }
  }
});
