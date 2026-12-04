import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pixelScale, pixelUnit } from '../src/core/pixelScale';

test('판의 배율은 원본 한 픽셀을 정수 개 물리 픽셀로 표시하고 가용 폭 안에 맞춘다', () => {
  for (const dpr of [1, 1.25, 1.5, 2, 3]) {
    for (const native of [99, 165, 198]) {
      for (const available of [234, 294, 399.5, 600]) {
        const scale = pixelScale(native, available, dpr);
        assert.equal(scale * dpr, Math.round(scale * dpr));
        assert.ok(native * scale <= available);
        assert.ok(native * (scale + 1 / dpr) > available);
      }
    }
  }
});

test('분수 화면 배율에서도 출력 캔버스를 CSS·물리 정수 좌표에 배치할 수 있다', () => {
  for (const dpr of [1, 1.1, 1.25, 1.5, 1.75, 2, 2.625, 3]) {
    const unit = pixelUnit(dpr);
    assert.equal(unit.css, Math.round(unit.css));
    assert.equal(unit.physical, Math.round(unit.physical));
    assert.ok(Math.abs(unit.css * dpr - unit.physical) < .0001);
  }
});
