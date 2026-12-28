import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLEAR, DISC, KEY_DEPTH, LABEL, LIGHT, LIT, PAPER, PLUNGE, SINK, createPainter, labelSize, type Materials } from '../src/ui/side/paint';
import { PUSH_MS, TRADE, pushAt, reelAt, tradeAt } from '../src/ui/side/trade';

const flat = (width: number, height: number, tone: number) => ({ width, height, value: new Float32Array(width * height).fill(tone), alpha: new Float32Array(width * height).fill(1) });
const materials: Materials = { tread: flat(220, 640, .45), rust: flat(220, 140, .5), button: flat(173, 130, .43), beam: flat(183, 14, .44), pebble: flat(215, 334, .5), nut: flat(33, 33, .6), screws: flat(60, 15, .6), rules: flat(374, 608, .77), tape: flat(374, 608, .77) };
const paint = () => createPainter(960, 540, 0, 0, { width: 960, height: 540, unit: 50 }, materials);
const count = (dots: Uint8Array, kind: number) => dots.reduce((n, d) => n + (d === kind ? 1 : 0), 0);

test('양옆 — 도전 버튼은 원판과 그 밑의 이름표를 덮는다', () => {
  const css = readFileSync('src/styles/side.css', 'utf8'), rule = /\.footer > \.btn, [^{]*\{([^}]*)\}/.exec(css)![1];
  const percent = (name: string) => Number(new RegExp(`${name}: ([\\d.]+)%`).exec(rule)![1]) / 100;
  equal(percent('left'), DISC.x);
  ok(percent('top') <= DISC.y - DISC.radius + .001 && percent('top') + percent('height') >= LABEL.y + LABEL.size / 2);
});

test('양옆 — 단추는 가리키면 원판만 밝아지고, 떼면 처음 그림으로 돌아온다', () => {
  for (const [w, h] of [[173, 130], [168, 92]]) {
    const p = paint(), box = { x0: 760, y0: 390, x1: 760 + w, y1: 390 + h };
    p.button(box, 0, false);
    const rest = p.dots.slice();
    equal(count(rest, LIGHT), 0);
    ok(count(rest, LIT) > Math.PI * (DISC.radius * h) ** 2 * .6, '원판만 판만큼 밝다');
    p.button(box, 0, true);
    const lit = count(p.dots, LIGHT), area = Math.PI * (DISC.radius * h) ** 2;
    ok(lit > area * .6 && lit < area * 1.05);
    p.button(box, 1, false); p.button(box, 0, false);
    deepEqual(p.dots, rest);
  }
});

test('양옆 — 가운데 판 쪽은 비워 두고, 테이프는 찢긴 끝 위로는 나오지 않는다', () => {
  const p = paint(), panel = { x0: 9, y0: 9, x1: 200, y1: 531 };
  p.drop(panel); p.tread(panel, 1); p.rust({ x0: 13, y0: 13, x1: 196, y1: 48 }, 1);
  for (let y = 0; y < 540; y++) equal(p.get(300, y), CLEAR);
  const t = createPainter(190, 300, 760, 70, { width: 960, height: 540, unit: 50 }, materials);
  t.tape({ x0: 773, y0: 62, x1: 942, y1: 370 }, 200);
  for (let x = 773; x < 942; x++) ok(t.get(x, 190) === CLEAR && t.get(x, 330) !== CLEAR);
  ok(t.get(850, 300) === PAPER);
});

test('쇠붙이 단추 — 꺼진 단추에는 밝은 점이 없고, 가리키면 더 밝아진다', () => {
  const look = (kind: 'on' | 'hot' | 'press' | 'off') => { const p = paint(); p.rust({ x0: 560, y0: 300, x1: 670, y1: 346 }, 1); p.knob(590, 323, 14, kind); return p.dots; };
  equal(count(look('off'), LIT) + count(look('off'), LIGHT), 0);
  ok(count(look('on'), LIT) > 300 && count(look('on'), LIGHT) === 0);
  ok(count(look('hot'), LIGHT) > 300 && count(look('press'), LIGHT) > 200);
});

test('양옆 — 종이의 안쪽에는 점을 찍지 않는다', () => {
  const p = paint(), b = { x0: 20, y0: 40, x1: 180, y1: 300 };
  p.paper(b, { x0: 28, y0: 50, x1: 170, y1: 290 });
  for (let y = 46; y < 290; y++) for (let x = 28; x < 172; x++) ok(p.get(x, y) === PAPER && p.tones[y * p.width + x] > 128);
});

test('양옆 — 쇠 단추는 누르면 왼쪽 아래로 들어가고, 못 누르는 단추는 들어간 채 어둡다', () => {
  const b = { x0: 100, y0: 200, x1: 130, y1: 222 };
  const draw = (look: 'on' | 'hot' | 'press' | 'off') => {
    const p = paint(); p.key(b, look, 1);
    let x = Infinity, y = Infinity, tone = 0, n = 0;
    for (let i = 0; i < p.dots.length; i++) if (p.tones[i] > 0 && p.dots[i] !== CLEAR) { x = Math.min(x, i % 960); y = Math.min(y, Math.floor(i / 960)); tone += p.tones[i]; n++; }
    return { x, y, tone: tone / n };
  };
  const [on, hot, press, off] = (['on', 'hot', 'press', 'off'] as const).map(draw);
  ok(hot.tone > on.tone * 1.15 && off.tone < on.tone * .6);
  for (const down of [press, off]) deepEqual([down.x, down.y], [on.x - SINK, on.y + SINK]);
});

test('양옆 — 도전 이름표는 원판과 겹치지 않고, 눌러도 그대로다', () => {
  for (const [w, h] of [[173, 130], [168, 92], [220, 124]]) {
    const b = { x0: 400, y0: 200, x1: 400 + w, y1: 200 + h }, size = labelSize(h), words = { width: size * 2 + 4, height: size, ink: new Float32Array((size * 2 + 4) * size).fill(1) };
    const paper = (press: number) => { const p = paint(); p.button(b, press, false, words); return [...p.dots].flatMap((d, i) => (d === PAPER ? [i] : [])); };
    const rest = paper(0), rows = rest.map((i) => Math.floor(i / 960));
    ok(rest.length > 400 && Math.min(...rows) > b.y0 + (DISC.y + DISC.radius) * h && Math.max(...rows) < b.y1);
    deepEqual(paper(1), rest);
  }
});

test('수순 위의 단추 — 구멍 바닥까지 들어가면 보이지 않고, 구멍 밖으로 나가지 않는다', () => {
  const b = { x0: 700, y0: 20, x1: 750, y1: 36 }, bright = (p: ReturnType<typeof paint>) => p.tones.reduce((sum, t, i) => sum + (p.dots[i] === PAPER ? t : 0), 0);
  const up = paint(), half = paint(), down = paint();
  up.plunge(b, 'on', 0, 24); half.plunge(b, 'on', 8, 24); down.plunge(b, 'on', PLUNGE, 24);
  ok(bright(up) > bright(half) && bright(half) > 0);
  equal(bright(down), 0);
  half.dots.forEach((d, i) => { const x = i % 960, y = Math.floor(i / 960); if (d === PAPER) ok(x >= b.x0 - KEY_DEPTH && x < b.x1 - KEY_DEPTH && y >= b.y0 + KEY_DEPTH && y < b.y1 + KEY_DEPTH); });
});

test('수순 위의 단추 — 고른 빠르기로 들어가 바닥에 머물다가, 단숨에 올라와 한 점 지나쳤다가 앉는다', () => {
  const { down, rest, up } = TRADE, at = (t: number) => tradeAt(t, down, rest, 2, 0);
  equal(at(-50), 2); equal(at(0), 2); equal(at(down), PLUNGE); equal(at(down + rest - 1), PLUNGE); equal(at(9999), 0);
  const steps = [150, 250, 350, 450].map((t) => at(t + 50) - at(t));
  ok(Math.max(...steps) - Math.min(...steps) < 1e-9);
  for (let t = 0; t < down + rest - 10; t += 10) ok(at(t + 10) >= at(t));
  equal(at(down + rest + up + 1), -1);
});

test('수순 테이프 — 새 종이는 단숨에 나와 조금 지나쳤다가, 떨지 않고 한 번만 자리를 잡는다', () => {
  equal(reelAt(0), 0); equal(reelAt(1), 1); equal(reelAt(2), 1);
  const seen = Array.from({ length: PUSH_MS + 1 }, (_, t) => pushAt(t, 300, 8)), top = seen.indexOf(Math.min(...seen));
  equal(seen[0], 300); equal(seen[top], -8); ok(Math.abs(seen[PUSH_MS]) < 1e-9);
  for (let t = 1; t <= PUSH_MS; t++) ok(t <= top ? seen[t] < seen[t - 1] : seen[t] >= seen[t - 1] && seen[t] < 1e-9);
});

test('양옆 — 쇠 단추와 볼트와 종이 위의 그림자도 점무늬로 찍는다', () => {
  // 재료가 고르면 매끈하게 칠한 면은 이웃한 점의 톤이 거의 같다. 점무늬면 뚜렷이 갈린다
  const broken = (p: ReturnType<typeof paint>, x0: number, y0: number, x1: number, y1: number) => {
    let most = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) most = Math.max(most, Math.abs(p.tones[y * 960 + x] - p.tones[y * 960 + x + 1]));
    return most > 60;
  };
  for (const dark of [false, true]) { const p = paint(); p.key({ x0: 400, y0: 200, x1: 460, y1: 230 }, 'on', 3, dark); ok(broken(p, 410, 208, 450, 222)); }
  const bolt = paint(); bolt.screw(480, 270, 0, true); ok(broken(bolt, 477, 267, 483, 273));
  const sheet = paint(), box = { x0: 400, y0: 200, x1: 560, y1: 320 }; sheet.paper(box, box);
  ok(!broken(sheet, 420, 220, 540, 300), '종이의 결은 매끈하다');
  for (let x = 420; x < 540; x++) sheet.shade(x, 250, .5);
  ok(broken(sheet, 420, 250, 539, 251));
});
