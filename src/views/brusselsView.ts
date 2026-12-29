import { armName, armTip, brussels, SIZE, type BrusselsMove, type BrusselsState } from '../families/brussels';
import paperUrl from '../assets/contents/paper-2.webp';
import { h } from '../ui/dom';
import { loadImage, readGray, type Gray } from '../ui/grayImage';
import { layPaper, numberSpots, pencil, tremble, type Look, type Stroke } from '../ui/pencilPaper';
import type { BoardView, ViewOptions } from './types';

const NS = 'http://www.w3.org/2000/svg';
/** 팔 끝을 잡거나 놓을 때 이만큼 가까우면 그 팔 끝으로 본다(판 좌표) */
const SNAP = 16;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/** 판 한 변의 점 수(가장 작아도 점 하나가 물리 픽셀 2개)와, 그림 한 변에서 판이 차지하는 비율. 나머지는 종이 둘레의 여백이다 */
const DOTS = 360, FIELD = 688 / 736;
/** 번호의 글꼴. 점 하나가 물리 픽셀이라 12px에서 선명하다 */
/** 번호의 글꼴과 높이(점). 넓은 화면은 명조, 좁은 화면은 본문의 숫자 */
const WIDE = { font: '20px "Kodus Pixel"', tall: 14 }, NARROW = { font: '12px "Chmess Numerals", Galmuri11', tall: 10 };
const numerals = () => (matchMedia('(min-width: 1000px)').matches ? WIDE : NARROW);
/** 연필 굵기(점): 팔과 선, 마지막에 그은 선 */
const THIN = 1.25, THICK = 1.8;

/** 손으로 그린 점들을 덜어 낸다(더글러스-포이커) */
function simplify(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  const len = Math.hypot(bx - ax, by - ay) || 1;
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
    if (d > far) { far = d; at = i; }
  }
  if (far <= tol) return [pts[0], pts[pts.length - 1]];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}

/**
 * 브뤼셀 새싹 판: 구겨진 종이에 연필로 십자와 선을 그린다. 그림은 캔버스 한 장이고, 그 위의 투명한 SVG가 손을 받는다.
 * 빈 팔 끝을 눌러 끌고 다른 빈 팔 끝에서 놓으면 선이 그어진다. 규칙에 맞지 않으면 그린 선이 잠깐 흐려졌다 사라진다.
 */
export function createBrusselsView(): BoardView {
  const root = svg('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, class: 'brussels-board', role: 'img', 'aria-label': '브뤼셀 새싹 판' });
  const tips = svg('g', { class: 'brussels-tips' });
  root.append(tips);
  const canvas = h('canvas', { class: 'photo-board', width: 1, height: 1, 'aria-hidden': 'true' });
  const context = canvas.getContext('2d')!;
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const el = h('div', { class: 'brussels-view' }, canvas);

  let state: BrusselsState | null = null;
  let options: ViewOptions = { interactive: false };
  let drawing: { from: number; pts: [number, number][] } | null = null;
  let fadeTimer = 0;
  /** 끄는 동안 그리는 선. 그을 수 없는 선은 흐리게 보였다 사라진다 */
  let draft: { points: number[]; rejected: boolean } | null = null, target = -1;
  let crease: Gray | null = null, sheet: { key: string; dots: Uint8Array } | null = null;
  let n = 0, frame = 0, disposed = false;
  let box = { x: 0, y: 0, size: SIZE };
  let pan: { x: number; y: number; left: number; top: number; button: number } | null = null;
  let pointer: number | null = null;
  let cursor: { clientX: number; clientY: number } | null = null;
  const unit = () => box.size / SIZE;
  const zoom = (factor: number, centre: [number, number]) => {
    const size = Math.max(SIZE / 1e6, Math.min(SIZE, box.size / factor));
    box = { x: centre[0] - (centre[0] - box.x) * size / box.size,
      y: centre[1] - (centre[1] - box.y) * size / box.size, size };
    applyBox();
    if (pan && cursor) pan = { ...pan, x: cursor.clientX, y: cursor.clientY, left: box.x, top: box.y };
  };
  el.append(root);
  root.setAttribute('aria-label', '브뤼셀 새싹 판. 선을 그리면서도 휠로 확대·축소할 수 있습니다. 확대 상태에서 휠 버튼을 누르고 끌거나 빈 곳을 끌어 이동할 수 있습니다.');
  const applyBox = () => {
    box.x = Math.max(0, Math.min(SIZE - box.size, box.x));
    box.y = Math.max(0, Math.min(SIZE - box.size, box.y));
    root.setAttribute('viewBox', `${box.x} ${box.y} ${box.size} ${box.size}`);
    paintDetails();
    refreshDraft();
  };

  const toBoard = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = root.getBoundingClientRect();
    return [box.x + ((e.clientX - r.left) / r.width) * box.size, box.y + ((e.clientY - r.top) / r.height) * box.size];
  };
  /** 가장 가까운 빈 팔 끝 */
  const nearestTip = (x: number, y: number, except = -1): number => {
    if (!state) return -1;
    let best = -1, bd = SNAP * unit();
    state.arms.forEach((a, i) => {
      if (a.used || i === except) return;
      const [tx, ty] = armTip(a);
      const d = Math.hypot(tx - x, ty - y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  const showDraft = (pts: [number, number][], rejected = false) => { draft = { points: pts.flat(), rejected }; repaint(); };
  const clearDraft = () => { draft = null; repaint(); };
  const markTarget = (i: number) => { target = i; repaint(); };
  function refreshDraft() {
    if (!drawing || !cursor) return;
    const p = toBoard(cursor);
    showDraft(pan ? drawing.pts : [...drawing.pts, p]);
    markTarget(pan ? -1 : nearestTip(p[0], p[1], drawing.from));
  }
  const startPan = (e: { clientX: number; clientY: number }, button: number) => {
    pan = { x: e.clientX, y: e.clientY, left: box.x, top: box.y, button };
    refreshDraft();
  };

  root.addEventListener('pointerdown', (e) => {
    if (!state || pointer !== null || (e.button !== 0 && e.button !== 1)) return;
    if (e.button === 1) e.preventDefault(); // 브라우저의 휠 버튼 자동 스크롤을 막는다.
    cursor = { clientX: e.clientX, clientY: e.clientY };
    const [x, y] = toBoard(e);
    const from = e.button === 0 && options.interactive && !brussels.outcome(state) ? nearestTip(x, y) : -1;
    if (from < 0 && box.size === SIZE) return;
    e.preventDefault();
    pointer = e.pointerId;
    window.clearTimeout(fadeTimer);
    root.setPointerCapture(e.pointerId);
    if (from < 0) { startPan(e, e.button); return; }
    drawing = { from, pts: [armTip(state.arms[from])] };
    showDraft(drawing.pts);
    markTarget(from);
  });
  root.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    cursor = { clientX: e.clientX, clientY: e.clientY };
    // 마우스의 두 번째 버튼을 누르거나 놓으면 pointerdown/up 대신 pointermove가 온다.
    if (e.pointerType === 'mouse') {
      const middle = (e.buttons & 4) !== 0;
      if (middle && !pan && box.size < SIZE) { startPan(e, 1); return; }
      if (!middle && pan?.button === 1) { pan = null; refreshDraft(); return; }
      // 왼쪽을 먼저 놓아도 휠 버튼을 놓을 때 선이 뒤늦게 확정되지 않게 한다.
      if (drawing && (e.buttons & 1) === 0) {
        finishDrawing(e);
        if (e.pointerId !== pointer) return;
      }
    }
    if (pan) {
      const r = root.getBoundingClientRect();
      box.x = pan.left - (e.clientX - pan.x) / r.width * box.size;
      box.y = pan.top - (e.clientY - pan.y) / r.height * box.size;
      applyBox(); return;
    }
    if (!drawing || !state) return;
    const p = toBoard(e);
    const last = drawing.pts[drawing.pts.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2 * unit()) drawing.pts.push(p);
    refreshDraft();
  });
  const finishDrawing = (e: { clientX: number; clientY: number }) => {
    if (!drawing || !state) return;
    const { from, pts } = drawing;
    drawing = null;
    markTarget(-1);
    const [x, y] = toBoard(e);
    const to = nearestTip(x, y, from);
    if (to < 0) { clearDraft(); return; }
    // 팔 끝 언저리에서 그린 점은 버린다(선은 팔 끝에서 곧게 나간다)
    const A = armTip(state.arms[from]), B = armTip(state.arms[to]);
    pts.push([x, y]);
    let start = 0, end = pts.length;
    while (start < end && Math.hypot(pts[start][0] - A[0], pts[start][1] - A[1]) < 11 * unit()) start++;
    while (end > start && Math.hypot(pts[end - 1][0] - B[0], pts[end - 1][1] - B[1]) < 11 * unit()) end--;
    const mid = pts.slice(start, end);
    // 좌표 반올림으로 좁은 통로를 없애지 않는다. 단순화한 선이 막히면 원래 점들도 검사한다.
    for (const points of [simplify(mid, 1.5 * unit()), mid]) {
      const m: BrusselsMove = { v: 3, a: from, b: to, path: points.flat() };
      if (brussels.isLegal(state, m)) { clearDraft(); options.onMove?.(m); return; }
    }
    // 그을 수 없는 선: 잠깐 흐리게 보여 주고 지운다
    showDraft([A, ...mid, B], true);
    fadeTimer = window.setTimeout(clearDraft, 600);
  };
  root.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
    if (pan) { pan = null; return; }
    finishDrawing(e);
  });
  root.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null; pan = null; drawing = null; markTarget(-1); clearDraft();
  });
  root.addEventListener('wheel', (e) => {
    e.preventDefault();
    cursor = { clientX: e.clientX, clientY: e.clientY };
    zoom(Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.005), toBoard(e));
  }, { passive: false });

  /** 손을 받는 자리: 빈 팔 끝 */
  function paintDetails() {
    if (!state) return;
    const live = options.interactive && !brussels.outcome(state);
    tips.replaceChildren(...(live ? state.arms.flatMap((a, i) => {
      if (a.used) return [];
      const [tx, ty] = armTip(a), r = 5 * unit();
      return [svg('rect', { x: tx - r, y: ty - r, width: r * 2, height: r * 2, 'data-arm': i, 'aria-label': `팔 ${armName(i)}` })];
    }) : []));
    repaint();
  }

  // ---------- 그림 ----------
  function repaint() { if (!frame && !disposed) frame = requestAnimationFrame(paint); }
  function paint() {
    frame = 0;
    if (disposed || !crease || !state || !n) return;
    const s = state, scale = box.size / (n * FIELD), look: Look = { left: box.x - (1 - FIELD) / 2 * n * scale, top: box.y - (1 - FIELD) / 2 * n * scale, unit: scale };
    const key = `${n} ${look.left} ${look.top} ${scale}`;
    if (sheet?.key !== key) sheet = { key, dots: layPaper(n, look, SIZE, crease) };
    const dots = sheet.dots.slice(), live = options.interactive && !brussels.outcome(s);
    const strokes: Stroke[] = [
      ...s.curves.map((points, i) => ({ points, width: i === s.curves.length - 1 ? THICK : THIN })),
      ...s.arms.map((a) => ({ points: [a.x, a.y, ...armTip(a)], width: THIN })),
    ];
    const place = (x: number, y: number): [number, number] => { const [dx, dy] = tremble(x, y); return [(x - look.left) / scale + dx, (y - look.top) / scale + dy]; };
    pencil(pen, n, look, strokes, (c, busy) => {
      const { font, tall } = numerals();
      c.font = font; c.textBaseline = 'alphabetic';
      const taken: [number, number, number, number][] = [];
      // 이 자리에 적으면 다른 번호나 선과 얼마나 겹치는지
      const clash = ([l, t, w, u]: [number, number, number, number]) => busy(l, t, w, u) + taken.reduce((sum, [x, y, v, h]) => sum + Math.max(0, Math.min(l + w, x + v) - Math.max(l, x)) * Math.max(0, Math.min(t + u, y + h) - Math.max(t, y)), 0);
      // 빈 팔의 번호부터 적는다. 다 쓴 팔의 번호는 자리가 있을 때만 적고, 없으면 확대했을 때 나온다
      for (const used of [false, true]) s.arms.forEach((a, i) => {
        if (a.used !== used) return;
        const [x, y] = place(...armTip(a));
        if (x < -12 || y < -12 || x > n + 12 || y > n + 12) return;
        if (live && !used) {
          const size = i === target ? 6 : 4;
          c.fillRect(Math.round(x) - size / 2, Math.round(y) - size / 2, size, size);
        }
        // 확대해도 글자 크기는 그대로다
        const name = armName(i), w = Math.ceil(c.measureText(name).width);
        let spot: [number, number, number, number] | null = null, least = Infinity;
        for (const [ox, oy] of numberSpots(a.dx, a.dy)) {
          const at: typeof taken[number] = [Math.round(x + ox * (5 + w / 2) - w / 2), Math.round(y + oy * ((oy > 0 ? 6 : 4) + tall / 2) - tall / 2), w, tall], worse = clash(at);
          if (worse < least) { least = worse; spot = at; }
        }
        if (!spot || (used && least > 2)) return;
        taken.push(spot);
        c.fillText(name, spot[0], spot[1] + (tall === 10 ? 9 : tall));
      });
    }, draft && { points: draft.points, width: THIN, faint: draft.rejected }, dots);
    const theme = getComputedStyle(el), rgb = (name: string) => { const v = parseInt(theme.getPropertyValue(name).trim().slice(1), 16); return 0xff000000 | (v & 255) << 16 | (v & 0xff00) | v >> 16; };
    const colors = [rgb('--bg'), rgb('--ink'), 0], pixels = context.createImageData(n, n), out = new Uint32Array(pixels.data.buffer);
    for (let i = 0; i < out.length; i++) out[i] = colors[dots[i]];
    context.putImageData(pixels, 0, 0);
  }
  /** 점이 물리 픽셀에 딱 맞게 캔버스 크기와 자리를 정한다 */
  function layout() {
    const rect = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!rect.width || disposed) return;
    const dot = Math.max(2, Math.round(rect.width * dpr / DOTS)) / dpr, count = Math.floor(rect.width / dot);
    if (count !== n) { n = count; canvas.width = canvas.height = pen.canvas.width = pen.canvas.height = n; }
    canvas.style.width = canvas.style.height = `${n * dot}px`;
    align(); repaint();
  }
  function align() {
    const dpr = window.devicePixelRatio || 1, rect = el.getBoundingClientRect();
    canvas.style.left = `${Math.round(rect.left * dpr) / dpr - rect.left}px`;
    canvas.style.top = `${Math.round(rect.top * dpr) / dpr - rect.top}px`;
  }
  const observer = new ResizeObserver(layout);
  observer.observe(el);
  window.addEventListener('resize', layout);
  window.addEventListener('scroll', align, true);
  void Promise.all([loadImage(paperUrl), document.fonts.load(WIDE.font, '1'), document.fonts.load(NARROW.font, '1가')]).then(([image]) => { crease = readGray(image); layout(); });
  applyBox();

  return {
    el, photo: true,
    dispose() {
      disposed = true; window.clearTimeout(fadeTimer); cancelAnimationFrame(frame); observer.disconnect();
      window.removeEventListener('resize', layout); window.removeEventListener('scroll', align, true);
    },
    update(raw, opts) {
      const s = raw as BrusselsState;
      state = s;
      options = opts;
      drawing = null;
      pan = null;
      if (pointer !== null && root.hasPointerCapture(pointer)) root.releasePointerCapture(pointer);
      pointer = null;
      const live = opts.interactive && !brussels.outcome(s);
      el.classList.toggle('interactive', live);
      paintDetails();
      clearDraft();
    },
  };
}
