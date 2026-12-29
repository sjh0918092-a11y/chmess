// 개안(따로따로) 화면: 타일 바닥의 빈칸을 누르면 그 자리가 갈라지며 눈을 뜬다. ×는 뜬 눈과 맞닿아 눈을 뜨게 할 수 없는 칸이다.
// 두 사람이 뜨게 하는 눈은 같다. 누가 떴는지는 수순에서만 알 수 있다.
import crossUrl from '../assets/eye/cross.webp';
import floorUrl from '../assets/eye/floor.webp';
import mapUrl from '../assets/eye/eye-map.webp';
import { spacing, type SpacingParams, type SpacingState } from '../families/spacing';
import { h } from '../ui/dom';
import { FRONT, OPEN_MS, TICK, TURN_MS, between, gazeAt, inSlit, lidsAt, paintEye, turnAt, type Gaze } from '../ui/eyeball';
import { loadImage, readGray, type Gray } from '../ui/grayImage';
import { CALM } from '../ui/machine/shade';
import { threshold } from '../ui/photoBoard';
import { crossProgress, crossStrokeOrder } from '../ui/crossStroke';
import type { BoardView, ViewOptions } from './types';

/** 칸과 바닥 그림의 크기. 판 한 변을 736으로 본다(1920×1080에서의 픽셀) */
const SIDE = 736, CELL = 108;
/** 바닥 그림은 한 줄에 여섯 칸짜리 판의 왼쪽 끝에서 시작하고, 다섯 칸짜리 판도 줄눈이 맞게 반 칸 더 넓다 */
const FLOOR_WIDTH = SIDE + CELL / 2, FLOOR_LEFT = (SIDE - 6 * CELL) / 2;
/** 판 한 변의 점 수. 화면 배율이 높으면 점 하나가 물리 픽셀 여러 개가 된다(가장 작아도 2) */
const DOTS = 360;
/** 눈알 지름(칸에 대한 비율) */
const EYE = .89;
/** ×의 높이(칸에 대한 비율). 직접 붓으로 써서 찍은 것(art-source/side/words.py --dry)이고, 도장처럼 보이지 않게 칸마다 뒤집는다 */
const CROSS = .6;
/** 새 ×는 무작위 순서로 80ms 간격에 최대 40ms의 흔들림을 더해 그리기 시작한다. */
const CROSS_GAP = 80, CROSS_JITTER = 40;
/** 방금 뜬 눈을 알아채기까지의 장면 수와, 한 장면씩 더 늦어지는 거리(칸) */
const NOTICE = 2, NOTICE_CELLS = 2.5;
const INK = 1, LIGHT = 2;
/** 줄눈의 밝기(바닥에 대한 비율) */
const JOINT = .3;

interface Eye { from: Gaze; to: Gaze; at: number; openedAt: number }

export function createEyeView({ rows, cols }: SpacingParams): BoardView {
  const left = (SIDE - cols * CELL) / 2 / SIDE, top = (SIDE - rows * CELL) / 2 / SIDE, step = CELL / SIDE;
  const canvas = h('canvas', { class: 'photo-board', width: 1, height: 1, 'aria-hidden': 'true' });
  const cells = Array.from({ length: rows * cols }, (_, i) => h('button', {
    class: 'cell', type: 'button', role: 'gridcell',
    onclick: () => { if (!cells[i].disabled) options.onMove?.(i); },
  }) as HTMLButtonElement);
  const board = h('div', {
    class: 'photo-cells', role: 'grid', 'aria-label': `가로 ${cols}칸, 세로 ${rows}칸 판`,
    style: `inset:${top * 100}% ${left * 100}%;grid-template:repeat(${rows}, 1fr) / repeat(${cols}, 1fr)`,
  }, ...cells);
  const label = (text: string, x: number, y: number) =>
    h('span', { class: 'photo-coord', 'aria-hidden': 'true', style: `left:${x * 100}%;top:${y * 100}%` }, text);
  const el = h('div', { class: 'eye-view' }, canvas, board,
    ...Array.from({ length: cols }, (_, c) => label(String.fromCharCode(97 + c), left + (c + .5) * step, top + (rows + .2) * step)),
    ...Array.from({ length: rows }, (_, r) => label(String(rows - r), left - .2 * step, top + (r + .5) * step)));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  let images: { floor: HTMLImageElement; map: Gray; cross: HTMLImageElement } | null = null;
  /** 눈과 ×를 올리기 전의 바닥. share는 먹색에 바탕색을 섞는 양(1~255가 0~1)이고, 물체를 얹은 자리는 0이다(photoBoard.ts와 같다) */
  let floor: { n: number; share: Uint8Array } | null = null;
  /** 칸의 크기에 맞춘 ×. ink는 점마다 물감이 묻은 정도(0~255)다 */
  let cross: { width: number; height: number; ink: Uint8Array; order: Float32Array[] } | null = null;
  let state: SpacingState | null = null;
  let options: ViewOptions = { interactive: false };
  let legal = new Set<number>();
  /** 마지막에 뜬 눈. 다른 눈은 이 눈을 본다 */
  let last = -1;
  const eyes = new Map<number, Eye>();
  const crosses = new Map<number, number>();
  let frame = 0, disposed = false;
  /** 모든 눈이 함께 장면을 넘기는 기준 시각과, 마지막으로 그린 장면 */
  let start = 0, shown = -1;
  const clock = () => start + Math.floor((performance.now() - start) / TICK + 1e-6) * TICK;

  const at = (i: number) => ({ c: i % cols, r: Math.floor(i / cols) });
  const gazeOf = (i: number): Gaze => last < 0 || i === last ? FRONT : gazeAt(at(last).c - at(i).c, at(last).r - at(i).r);
  const gazeNow = (e: Eye, now: number) => between(e.from, e.to, turnAt(now - e.at));

  /** 바닥을 점으로 찍는다. 둘 수 없는 바깥 타일은 어둡게 누르고, 줄눈은 한 점 굵기로 긋는다 */
  function layFloor(n: number) {
    const unit = n / SIDE, wide = Math.round(FLOOR_WIDTH * unit), shift = Math.round((FLOOR_LEFT - left * SIDE + (left * SIDE > FLOOR_LEFT ? CELL : 0)) * unit);
    const photo = readGray(images!.floor, wide, n).value, share = new Uint8Array(n * n), size = step * n;
    const x0 = left * n, y0 = top * n, right = x0 + cols * size, bottom = y0 + rows * size;
    const joint = (v: number, start: number) => Math.abs(v - Math.round(start + Math.round((v - start) / size) * size)) < .5;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      let v = photo[y * wide + Math.min(wide - 1, x + shift)] + .07 * (x - y) / n;
      if (x < Math.round(x0) || x >= Math.round(right) || y < Math.round(y0) || y >= Math.round(bottom)) v = .46 + (v - .9) * .75;
      // 줄눈은 새까만 선이 아니라 바닥보다 어두운 골이다
      const seam = joint(x, x0) || joint(y, y0), tone = Math.min(1, Math.max(0, seam ? v * JOINT : v));
      share[i] = 1 + 254 * ((!seam && v < threshold(x, y) ? 0 : 1 - CALM) * (seam ? tone : 1) + CALM * tone);
    }
    floor = { n, share };
  }

  function layCross(n: number) {
    const image = images!.cross, height = Math.round(step * n * CROSS), width = Math.round(height * image.naturalWidth / image.naturalHeight);
    const context = h('canvas', { width, height }).getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high'; context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    cross = { width, height, ink: Uint8Array.from({ length: width * height }, (_, i) => data[i * 4 + 3]), order: Array.from({ length: 4 }, (_, turn) => crossStrokeOrder(width, height, turn)) };
  }

  function draw() {
    cancelAnimationFrame(frame); frame = 0;
    if (disposed || !floor || !cross || !images || !state) return;
    const now = clock(), { n } = floor, dots = new Uint8Array(n * n), share = floor.share.slice(), glow = new Uint8Array(n * n), size = step * n;
    const put = (x: number, y: number, kind: number) => { if (x >= 0 && y >= 0 && x < n && y < n) { dots[y * n + x] = kind; share[y * n + x] = 0; } };
    const middle = (i: number) => ({ x: (left + (at(i).c + .5) * step) * n, y: (top + (at(i).r + .5) * step) * n });
    let moving = false;

    const { width: cw, height: ch, ink, order } = cross, smear = new Uint8Array(n * n);
    for (let i = 0; i < cells.length; i++) {
      if (state.cells[i] !== -1 || legal.has(i)) continue;
      const { x, y } = middle(i), cx = Math.round(x), cy = Math.round(y);
      const { c, r } = at(i), turn = (c * 3 + r * 5 + (c * r >> 1)) & 3, x0 = cx - (cw >> 1), y0 = cy - (ch >> 1);
      const elapsed = performance.now() - (crosses.get(i) ?? -Infinity), progress = reduce.matches ? 1 : crossProgress(elapsed, OPEN_MS);
      if (!reduce.matches && elapsed < OPEN_MS) moving = true;
      for (let v = 0; v < ch; v++) for (let u = 0; u < cw; u++) {
        const source = (turn & 2 ? ch - 1 - v : v) * cw + (turn & 1 ? cw - 1 - u : u);
        if (progress >= 1 || (progress > 0 && order[turn][v * cw + u] < progress)) smear[(y0 + v) * n + x0 + u] = ink[source];
      }
    }

    const d = 2 * Math.round(size * EYE / 2), fall = Math.max(2, Math.round(size / 20)), pad = fall + 2, w = d + 2 * pad;
    const value = new Float32Array(d * d), solid = new Uint8Array(w * w);
    for (const [i, eye] of eyes) {
      const open = lidsAt(now - eye.openedAt);
      if (now - eye.openedAt < OPEN_MS || now - eye.at < TURN_MS) moving = true;
      const { x, y } = middle(i), x0 = Math.round(x) - d / 2, y0 = Math.round(y) - d / 2;
      paintEye(value, d, images.map, gazeNow(eye, now), i * 2.4);
      solid.fill(0);
      for (let r = 0; r < d; r++) for (let c = 0; c < d; c++)
        if (value[r * d + c] >= 0 && inSlit((c + .5) / d * 2 - 1, (r + .5) / d * 2 - 1, open)) solid[(r + pad) * w + c + pad] = 1;
      for (let r = 0; r < w; r++) for (let c = 0; c < w; c++) {
        if (solid[r * w + c]) {
          // 눈은 타일에 박혀 있다. 구멍의 턱이 빛이 오는 오른쪽 위에서 눈알에 얇은 그늘을 드리운다(길면 깊이 빠진 것처럼 보인다). 실금일 때는 흰자와 동공이 그대로 비친다
          let k = 1;
          while (k <= fall && solid[(r - k) * w + c + k]) k++;
          const lip = open <= .1 || k > fall ? 1 : .6 + .4 * (k - 1) / fall;
          const tone = Math.min(1, Math.max(0, (value[(r - pad) * d + c - pad] - .06) / .79)) * lip, on = tone > threshold(c, r), px = x0 + c - pad, py = y0 + r - pad;
          put(px, py, on ? LIGHT : INK);
          if (px >= 0 && py >= 0 && px < n && py < n) glow[py * n + px] = 1 + 254 * ((on ? 1 - CALM : 0) + CALM * tone);
          continue;
        }
        // 바닥에는 그림자가 없다. 왼쪽 아래의 턱만 빛을 받는다
        const px = x0 + c - pad, py = y0 + r - pad;
        if (solid[(r - 1) * w + c + 1] && px >= 0 && py >= 0 && px < n && py < n) glow[py * n + px] = 1 + 254 * .63;
      }
    }

    const theme = getComputedStyle(document.documentElement);
    const rgb = (hex: string) => { const v = parseInt(hex.trim().slice(1), 16); return 0xff000000 | (v & 255) << 16 | (v & 0xff00) | v >> 16; };
    const colors = ['--bg', '--ink', '--eye'].map((name) => rgb(theme.getPropertyValue(name)));
    const context = canvas.getContext('2d')!, pixels = context.createImageData(n, n), out = new Uint32Array(pixels.data.buffer);
    /** 먹색에서 to색까지를 255단계로 */
    const ramp = (to: number) => Uint32Array.from({ length: 256 }, (_, s) => [0, 8, 16].reduce((c, bit) => {
      const ink = colors[INK] >> bit & 255;
      return c | Math.round(ink + ((to >> bit & 255) - ink) * Math.max(0, s - 1) / 254) << bit;
    }, 0xff000000));
    const stone = ramp(colors[0]), wet = ramp(colors[LIGHT]);
    for (let i = 0; i < dots.length; i++) out[i] = glow[i] ? wet[glow[i]] : share[i] ? stone[share[i]] : colors[dots[i]];
    // ×의 획은 점으로만 얹는다. 번진 가장자리에서는 점이 성기다
    for (let i = 0; i < out.length; i++) if (smear[i] / 255 > .3 + .4 * threshold(i % n, Math.floor(i / n))) out[i] = colors[INK];
    context.putImageData(pixels, 0, 0);
    shown = now;
    if (moving) frame = requestAnimationFrame(next);
  }
  /** 눈은 장면마다 넘기고, ×를 쓰는 동안은 붓 끝을 계속 진행한다. */
  function next() {
    const writing = !reduce.matches && [...crosses.values()].some(at => performance.now() - at < OPEN_MS);
    if (!writing && clock() === shown) frame = requestAnimationFrame(next); else draw();
  }

  /** 점이 물리 픽셀에 딱 맞게 캔버스 크기와 자리를 정한다 */
  function layout() {
    const width = el.getBoundingClientRect().width;
    if (!images || !width || disposed) return;
    const dpr = window.devicePixelRatio || 1, dot = Math.max(2, Math.round(width * dpr / DOTS)) / dpr, n = Math.floor(width / dot);
    canvas.style.width = canvas.style.height = `${n * dot}px`;
    if (floor?.n !== n) { canvas.width = canvas.height = n; layFloor(n); layCross(n); }
    align();
    draw();
  }
  function align() {
    const dpr = window.devicePixelRatio || 1, box = el.getBoundingClientRect();
    canvas.style.left = `${Math.round(box.left * dpr) / dpr - box.left}px`;
    canvas.style.top = `${Math.round(box.top * dpr) / dpr - box.top}px`;
  }
  const observer = new ResizeObserver(layout);
  observer.observe(el);
  window.addEventListener('resize', layout);
  window.addEventListener('scroll', align, true);
  void Promise.all([loadImage(floorUrl), loadImage(mapUrl), loadImage(crossUrl)]).then(([photo, map, cross]) => {
    if (disposed) return;
    images = { floor: photo, map: readGray(map), cross };
    layout();
    el.dataset.loaded = 'true';
  }).catch(() => {
    if (!disposed) el.append(h('p', { role: 'alert' }, '눈을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'));
  });

  return {
    el,
    photo: true,
    update(raw, opts) {
      const next = raw as SpacingState, before = clock(), placed = opts.effect?.placed?.[0] ?? -1, still = reduce.matches || !state;
      const changed = next.occupied !== state?.occupied;
      if (placed !== last || next.occupied !== state?.occupied) start = performance.now();
      const now = clock();
      last = placed;
      state = next;
      options = opts;
      legal = new Set(spacing.moves(next));
      const writing: number[] = [];
      for (let i = 0; i < cells.length; i++) {
        if (next.cells[i] !== -1 || legal.has(i)) { crosses.delete(i); continue; }
        if (!crosses.has(i) || changed && !opts.animate || reduce.matches) {
          if (opts.animate && !still) writing.push(i);
          else crosses.set(i, -Infinity);
        }
      }
      // 시작 시각은 새로 막힌 칸에 한 번만 뽑는다. 다시 그리거나 크기를 바꿔도 유지한다.
      for (let j = writing.length - 1; j > 0; j--) {
        const k = Math.floor(Math.random() * (j + 1));
        [writing[j], writing[k]] = [writing[k], writing[j]];
      }
      writing.forEach((i, j) => crosses.set(i, now + j * CROSS_GAP + (j ? Math.random() * CROSS_JITTER : 0)));
      for (let i = 0; i < cells.length; i++) {
        if (next.cells[i] === -1) { eyes.delete(i); continue; }
        const to = gazeOf(i), eye = eyes.get(i);
        if (!eye) { eyes.set(i, { from: to, to, at: -Infinity, openedAt: opts.animate && i === last && !still ? now : -Infinity }); continue; }
        // 같은 국면을 다시 그리면(봇이 생각 중으로 바뀔 때) 하던 움직임을 그대로 잇는다
        if (eye.to.x === to.x && eye.to.y === to.y) continue;
        const far = last < 0 ? 0 : Math.hypot(at(last).c - at(i).c, at(last).r - at(i).r);
        eye.from = gazeNow(eye, before); eye.to = to; eye.at = still ? -Infinity : now + (NOTICE + Math.floor(far / NOTICE_CELLS)) * TICK;
      }
      const key = new Set((opts.highlight ?? []) as number[]);
      cells.forEach((cell, i) => {
        const open = next.cells[i] !== -1;
        cell.disabled = !opts.interactive || !legal.has(i);
        cell.classList.toggle('key', key.has(i));
        cell.setAttribute('aria-label', `${spacing.label(next, i)} ${open ? '뜬 눈' : legal.has(i) ? '빈칸' : '눈을 뜨게 할 수 없음'}`);
      });
      draw();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect();
      window.removeEventListener('resize', layout);
      window.removeEventListener('scroll', align, true);
    },
  };
}
