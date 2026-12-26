import { test } from 'node:test';
import { equal, ok, deepEqual } from 'node:assert/strict';
import { KING_HOME, boardToPhoto, createBoardScene, depth, dotSize, photoToBoard, placeBoard, presence } from '../src/ui/boardPhoto';

test('메인 체스판 — 판 좌표와 사진 좌표가 서로 되돌아오고 가까울수록 크다', () => {
  for (const [u, v] of [[0, 0], [3.5, 3.5], [8, 1], [2, 7]]) {
    const p = boardToPhoto(u, v), b = photoToBoard(p.x, p.y);
    ok(Math.abs(b.u - u) < 1e-6 && Math.abs(b.v - v) < 1e-6);
  }
  ok(Math.abs(depth(KING_HOME.u, KING_HOME.v) - 1) < 1e-9);
  ok(depth(1.5, 1.5) < 1 && depth(5.5, 5.5) > 1);
});

test('메인 체스판 — 킹이 서는 아홉 자리가 PC 화면 안에 들어온다', () => {
  for (const [w, h] of [[1280, 720], [1280, 800], [1366, 768], [1920, 1080], [1920, 1200], [2560, 1440], [3440, 1440], [3840, 2160]]) {
    const { scale, left, top } = placeBoard(w, h);
    for (const u of [1.5, 3.5, 5.5]) for (const v of [1.5, 3.5, 5.5]) {
      const p = boardToPhoto(u, v), x = left + p.x * scale, y = top + p.y * scale;
      ok(x > 0 && x < w - 40 && y > 0 && y < h - 40, `${w}x${h} (${u}, ${v})`);
    }
    ok(left + 2352 * scale > w && top + 1568 * scale > h, '오른쪽과 아래는 화면 끝까지 이어진다');
  }
  equal(dotSize(720), 2); equal(dotSize(1080), 2); equal(dotSize(1440), 3); equal(dotSize(2160), 4);
});

test('메인 체스판 — 제목 자리와 사진 끝은 비우고 판 가운데는 남긴다', () => {
  const clear = [{ x: 545, y: 575 }, { x: 250, y: 680 }];
  equal(presence(100, 670, clear), 0);
  equal(presence(500, 500, clear), 0);
  equal(presence(0, 1000, clear), 0);
  equal(presence(1250, 815, clear), 1);
});

test('메인 체스판 — 밝은색은 킹에만 쓰고, 킹은 옮겨도 흔적을 남기지 않는다', () => {
  const gray = (width: number, height: number, tone: number) => ({ width, height, value: new Float32Array(width * height).fill(tone), alpha: new Float32Array(width * height).fill(1) });
  const width = 960, height = 540, bg = [1, 1, 1] as const, ink = [2, 2, 2] as const, light = [3, 3, 3] as const;
  const scene = createBoardScene(new Float32Array(width * height).fill(.4), width, height, { scale: .4, left: 185, top: 5 }, [{ x: 0, y: 0 }], gray(80, 180, .9), gray(290, 90, .5), { bg, ink, light });
  const bounds = (data: Uint8ClampedArray) => {
    let n = 0, sum = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] === 3) { n++; sum += i / 4 % width; }
    return { n, x: sum / n };
  };
  const home = scene.render(3.5, 3.5).slice(), a = bounds(home), b = bounds(scene.render(1.5, 3.5));
  ok(a.n > 1000 && b.n < a.n && b.x > a.x + 50); // 멀어져 작아지고 오른쪽 위로 간다
  deepEqual(scene.render(3.5, 3.5), home);
});
