import { test } from 'node:test';
import { deepEqual, equal, ok } from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAP, CLEAR, INK, KEY_DEPTH, LIGHT, LIT, PAPER, PLUNGE, SINK, STEEL, SWITCH, TACT, bezelFace, createPainter, keyHole, labelSize, type Materials } from '../src/ui/side/paint';
import { PUSH_MS, TRADE, pushAt, reelAt, tradeAt } from '../src/ui/side/trade';

const flat = (width: number, height: number, tone: number) => ({ width, height, value: new Float32Array(width * height).fill(tone), alpha: new Float32Array(width * height).fill(1) });
/** 스위치 사진의 자리만 흉내 낸 것: 몸통과 양옆의 다리 넷 */
const tact = flat(530, 250, .5);
for (let y = 0; y < 250; y++) for (let x = 0; x < 530; x++) {
  const u = Math.abs(x + .5 - TACT.x), v = Math.abs(y + .5 - TACT.y), half = TACT.size / 2;
  tact.alpha[y * 530 + x] = Math.max(u, v) < half || (u < half + 150 && Math.abs(v - 68) < 13) ? 1 : 0;
}
const materials: Materials = { tread: flat(220, 640, .45), rust: flat(220, 140, .5), button: flat(173, 130, .43), beam: flat(183, 14, .44), pebble: flat(215, 334, .5), nut: flat(33, 33, .6), screws: flat(60, 15, .6), crosses: flat(60, 15, .4), rules: flat(374, 608, .77), tape: flat(374, 608, .77), bezel: flat(312, 312, .6), tact, crate: flat(362, 272, .5) };
const paint = () => createPainter(960, 540, 0, 0, { width: 960, height: 540, unit: 50 }, materials);
const count = (dots: Uint8Array, kind: number) => dots.reduce((n, d) => n + (d === kind ? 1 : 0), 0);

test('양옆 — 도전 버튼은 스위치의 둥근 단추만 덮는다', () => {
  const css = readFileSync('src/styles/side.css', 'utf8'), rule = /\.footer > \.btn, [^{]*\{([^}]*)\}/.exec(css)![1];
  const percent = (name: string) => Number(new RegExp(`${name}: ([\\d.]+)%`).exec(rule)![1]) / 100;
  ok(rule.includes('left: calc(50% + var(--aside, 0px))'));
  ok(Math.abs(percent('top') - CAP.y) < .001 && Math.abs(percent('height') - CAP.radius * 2) < .001);
  ok(/aspect-ratio: 1; border-radius: 50%/.test(rule), '네모가 아니라 동그라미 안에서만 눌린다');
});

test('양옆 — 도전 스위치는 가리키면 둥근 단추만 빛나고, 떼면 처음 그림으로 돌아온다', () => {
  for (const [w, h] of [[173, 130], [168, 92], [220, 124]]) {
    const p = paint(), box = { x0: 720, y0: 390, x1: 720 + w, y1: 390 + h }, n = SWITCH.size * h / TACT.size, radius = TACT.radius * n;
    const cx = Math.round(box.x0 + SWITCH.x * w), cy = Math.round(box.y0 + SWITCH.y * h) - TACT.up * n;
    p.button(box, 0, false);
    const rest = p.dots.slice(), tones = p.tones.slice();
    equal(count(rest, LIGHT), 0);
    const only = paint(); only.tact(480, 270, SWITCH.size * h, SWITCH.leg * h, 0, false); // 빈 바탕에 스위치만 찍는다
    ok(count(only.dots, LIT) > 0 && only.dots.every((d) => d === CLEAR || d === LIT || d === INK) && only.tones.every((t) => t === 0), '중간톤 없이 두 색의 점으로만 찍는다');
    for (const press of [0, 1]) {
      p.button(box, press, true);
      const lit = count(p.dots, LIGHT), area = Math.PI * radius ** 2;
      ok(lit > area * .5 && lit < area * 1.05);
      p.dots.forEach((d, i) => {
        const x = i % 960, y = Math.floor(i / 960), far = Math.hypot(x + .5 - cx, y + .5 - cy);
        if (d === LIGHT) ok(far < radius + 2.2);
        if (!press && far > radius) ok(d === rest[i] && p.tones[i] === tones[i], '몸통과 다리는 그대로다');
      });
    }
    p.button(box, 0, false);
    deepEqual(p.dots, rest); deepEqual(p.tones, tones);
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

test('양옆 — 도전 이름표는 스위치와 겹치지 않고, 눌러도 그대로다', () => {
  for (const [w, h] of [[173, 130], [168, 92], [220, 124]]) {
    const b = { x0: 400, y0: 200, x1: 400 + w, y1: 200 + h }, size = labelSize(h), words = { width: size * 2 + 4, height: size, ink: new Float32Array((size * 2 + 4) * size).fill(1) };
    const bottom = Math.round(b.y0 + SWITCH.y * h) + SWITCH.size * h / 2, draw = (press: number, label = true) => { const p = paint(); p.button(b, press, false, label ? words : undefined); return p; };
    const below = ({ dots }: { dots: Uint8Array }) => [...dots].flatMap((d, i) => (d === PAPER && Math.floor(i / 960) >= bottom ? [i] : []));
    const rest = draw(0), label = below(rest), rows = label.map((i) => Math.floor(i / 960));
    ok(label.length > 400 && Math.max(...rows) < b.y1);
    deepEqual(below(draw(1)), label);
    // 이름표가 있든 없든 스위치는 그대로다
    const bare = draw(0, false);
    for (let y = b.y0; y < Math.floor(bottom); y++) for (let x = b.x0; x < b.x1; x++) equal(rest.get(x, y), bare.get(x, y));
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

test('수순 위의 단추 — 한 단추가 구멍 전체를 쓰면 기존의 가림과 모서리를 그대로 유지한다', () => {
  const b = { x0: 700, y0: 20, x1: 750, y1: 36 };
  for (const look of ['on', 'off'] as const) for (const depth of [-1, 0, SINK, KEY_DEPTH, KEY_DEPTH + 1, 8, 11, PLUNGE]) {
    const previous = paint(), full = paint();
    previous.plunge(b, look, depth, 24); full.plunge(b, look, depth, 24, keyHole(b));
    deepEqual(full.dots, previous.dots); deepEqual(full.tones, previous.tones);
  }
});

test('수순 위의 긴 구멍 — 두 단추는 서로를 덮지 않고, 사이에 쇠 칸막이가 생기지 않는다', () => {
  const a = { x0: 700, y0: 20, x1: 750, y1: 36 }, b = { ...a, x0: 756, x1: 806 }, hole = keyHole({ ...a, x1: b.x1 });
  for (const depth of [5, 8, 11, PLUNGE]) {
    const draw = (reverse: boolean) => {
      const p = paint(); p.hole(hole);
      for (const [box, seed] of reverse ? [[b, 28], [a, 24]] as const : [[a, 24], [b, 28]] as const) p.plunge(box, 'on', depth, seed, hole);
      return p;
    };
    const p = draw(false), reversed = draw(true);
    deepEqual(p.dots, reversed.dots); deepEqual(p.tones, reversed.tones);
    for (let y = hole.y0 + 2; y < hole.y1 - 2; y++) for (let x = a.x1 - depth; x < b.x0 - depth; x++) equal(p.get(x, y), INK);
    if (depth === PLUNGE) equal(count(p.dots, PAPER), 0);
    else ok(count(p.dots, PAPER) > 0, '구멍으로 들어가는 두 단추가 보인다');
  }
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

test('양옆 — 쇠 단추와 종이 위의 그림자도 점무늬로 찍는다', () => {
  // 재료가 고르면 매끈하게 칠한 면은 이웃한 점의 톤이 거의 같다. 점무늬면 뚜렷이 갈린다
  const broken = (p: ReturnType<typeof paint>, x0: number, y0: number, x1: number, y1: number) => {
    let most = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) most = Math.max(most, Math.abs(p.tones[y * 960 + x] - p.tones[y * 960 + x + 1]));
    return most > 60;
  };
  for (const dark of [false, true]) { const p = paint(); p.key({ x0: 400, y0: 200, x1: 460, y1: 230 }, 'on', 3, dark); ok(broken(p, 410, 208, 450, 222)); }
  // 육각 볼트와 십자 나사는 중간톤 없이 두 색의 점으로만 찍는다
  const head = (p: ReturnType<typeof paint>) => Array.from({ length: 49 }, (_, i) => [477 + i % 7, 267 + Math.floor(i / 7)]).map(([x, y]) => ({ kind: p.get(x, y), tone: p.tones[y * 960 + x] }));
  const bolt = paint(); bolt.screw(480, 270, 0);
  deepEqual([...new Set(head(bolt).map((d) => d.kind))].sort(), [INK, PAPER]); ok(head(bolt).every((d) => d.tone === 0));
  // 종이를 박은 나사는 종이 색이 아니라 쇠 색의 점으로 찍는다
  const cross = paint(); cross.paper({ x0: 400, y0: 200, x1: 560, y1: 320 }, { x0: 400, y0: 200, x1: 560, y1: 320 }); cross.screw(480, 270, 0, true);
  deepEqual([...new Set(head(cross).map((d) => d.kind))].sort(), [INK, STEEL]); ok(head(cross).every((d) => d.tone === 0));
  const sheet = paint(), box = { x0: 400, y0: 200, x1: 560, y1: 320 }; sheet.paper(box, box);
  ok(!broken(sheet, 420, 220, 540, 300), '종이의 결은 매끈하다');
  for (let x = 420; x < 540; x++) sheet.shade(x, 250, .5);
  ok(broken(sheet, 420, 250, 539, 251));
});

test('콘솔 — 선후공은 쇠테 안의 원판만 눌리고, 테와 원판 사이에 틈이 있다', () => {
  const css = readFileSync('src/styles/console.css', 'utf8'), [, reach, down] = /clip-path: circle\(([\d.]+)% at 50% ([\d.]+)%\)/.exec(css)!.map(Number);
  for (const size of [78, 46]) {
    const face = bezelFace(size), p = paint(), b = { x0: 100, y0: 100, x1: 100 + size, y1: 100 + size }, c = 100 + size / 2;
    ok(Math.abs(reach / 100 * size - face.radius) < 1 && Math.abs((down / 100 - .5) * size - face.drop) < 1);
    p.knob(c, c + face.drop, face.radius, 'hot'); p.bezel(b);
    const at = (r: number) => p.get(Math.floor(c + r), Math.floor(c + face.drop));
    equal(at(face.radius - 1), LIGHT); equal(at(face.radius + 1.6), INK);
    ok(count(p.dots, LIT) > size * 2, '쇠테는 가리켜도 그대로다');
  }
});
