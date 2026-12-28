import { test } from 'node:test';
import { equal, ok } from 'node:assert/strict';
import { PINION, WHEEL_TEETH, placeDrive, shaftAngle, wheelAngle, type Side } from '../src/ui/machine/drive';
import { BEARING, M, PITCH } from '../src/ui/machine/shapes';

const wrap = (a: number, n: number) => Math.abs(a - n * Math.round(a / n));

test('철판 장치 — 철판이 어디서 끝나든 받침, 피니언, 큰 톱니가 차례로 그 밖에 놓인다', () => {
  for (const side of [-1, 1] as Side[]) for (const edge of [3.76, 3.9, 4.8, 4.95]) {
    const d = placeDrive(side, side * edge), out = (x: number) => x * side - edge, pinion = d.pinion.map(out).sort((a, b) => a - b);
    ok(out(d.bearing) - BEARING > 0 && out(d.bearing) + BEARING < pinion[0]);
    const rim = out(d.wheel) - M * d.teeth / 2;
    ok(rim > pinion[0] && rim < pinion[1]);
  }
});

test('철판 장치 — 큰 톱니의 이는 도는 내내 피니언의 이 사이에 있다', () => {
  equal(shaftAngle(1) - shaftAngle(0), Math.PI);
  for (const side of [-1, 1] as Side[]) for (const tab of [-.03, 0, .4, 1, 1.03]) {
    const teeth = WHEEL_TEETH[side], a = wheelAngle({ side, teeth }, tab), height = (side < 0 ? a : Math.PI - a) * M * teeth / 2;
    ok(Math.abs(wrap(height - shaftAngle(tab) * PINION, PITCH) - PITCH / 2) < 1e-6);
  }
});
