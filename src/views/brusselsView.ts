import { armTip, brussels, SIZE, type BrusselsMove, type BrusselsState } from '../families/brussels';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

const NS = 'http://www.w3.org/2000/svg';
/** 팔 끝을 잡거나 놓을 때 이만큼 가까우면 그 팔 끝으로 본다(판 좌표) */
const SNAP = 16;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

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
 * 브뤼셀 새싹 판: 십자와 그은 선을 SVG로 그린다.
 * 빈 팔 끝을 눌러 끌고 다른 빈 팔 끝에서 놓으면 선이 그어진다. 규칙에 맞지 않으면 그린 선이 잠깐 흐려졌다 사라진다.
 */
export function createBrusselsView(): BoardView {
  const root = svg('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, class: 'brussels-board', role: 'img', 'aria-label': '브뤼셀 새싹 판' });
  const frame = svg('rect', { x: 0, y: 0, width: SIZE, height: SIZE, class: 'brussels-frame' });
  const curves = svg('g', { class: 'brussels-curves' });
  const arms = svg('g', { class: 'brussels-arms' });
  const labels = svg('g', { class: 'brussels-labels' });
  const tips = svg('g', { class: 'brussels-tips' });
  const draft = svg('polyline', { class: 'brussels-draft' });
  root.append(frame, curves, arms, labels, tips, draft);
  const el = h('div', { class: 'brussels-view' });

  let state: BrusselsState | null = null;
  let options: ViewOptions = { interactive: false };
  let drawing: { from: number; pts: [number, number][] } | null = null;
  let fadeTimer = 0;
  let box = { x: 0, y: 0, size: SIZE };
  let pan: { x: number; y: number; left: number; top: number; button: number } | null = null;
  let pointer: number | null = null;
  let cursor: { clientX: number; clientY: number } | null = null;
  const unit = () => box.size / SIZE;
  const zoom = (factor: number, centre: [number, number] = [box.x + box.size / 2, box.y + box.size / 2]) => {
    const size = Math.max(SIZE / 1e6, Math.min(SIZE, box.size / factor));
    box = { x: centre[0] - (centre[0] - box.x) * size / box.size,
      y: centre[1] - (centre[1] - box.y) * size / box.size, size };
    applyBox();
    if (pan && cursor) pan = { ...pan, x: cursor.clientX, y: cursor.clientY, left: box.x, top: box.y };
  };
  const zoomIn = h('button', { class: 'link', type: 'button', onclick: () => zoom(2) }, '확대');
  const zoomOut = h('button', { class: 'link', type: 'button', onclick: () => zoom(0.5) }, '축소');
  const reset = h('button', { class: 'link', type: 'button', onclick: () => {
    if (drawing) return;
    box = { x: 0, y: 0, size: SIZE }; applyBox();
  } }, '전체 보기');
  el.append(root, h('div', { class: 'brussels-zoom' }, zoomIn, zoomOut, reset));
  root.setAttribute('aria-label', '브뤼셀 새싹 판. 선을 그리면서도 휠로 확대·축소할 수 있습니다. 확대 상태에서 휠 버튼을 누르고 끌거나 빈 곳을 끌어 이동할 수 있습니다.');
  const applyBox = () => {
    box.x = Math.max(0, Math.min(SIZE - box.size, box.x));
    box.y = Math.max(0, Math.min(SIZE - box.size, box.y));
    root.setAttribute('viewBox', `${box.x} ${box.y} ${box.size} ${box.size}`);
    zoomIn.disabled = box.size <= SIZE / 1e6;
    zoomOut.disabled = reset.disabled = box.size === SIZE;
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
  const showDraft = (pts: [number, number][], cls = '') => {
    draft.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
    draft.setAttribute('class', `brussels-draft${cls ? ` ${cls}` : ''}`);
  };
  const clearDraft = () => { draft.setAttribute('points', ''); draft.setAttribute('class', 'brussels-draft'); };
  const markTarget = (i: number) => {
    tips.querySelectorAll('.target').forEach((t) => t.classList.remove('target'));
    if (i >= 0) tips.querySelector(`[data-arm="${i}"]`)?.classList.add('target');
  };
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
      const m: BrusselsMove = { v: 2, a: from, b: to, path: points.flat() };
      if (brussels.isLegal(state, m)) { clearDraft(); options.onMove?.(m); return; }
    }
    // 그을 수 없는 선: 잠깐 흐리게 보여 주고 지운다
    showDraft([A, ...mid, B], 'rejected');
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

  function paintDetails() {
    if (!state) return;
    const s = state;
    labels.replaceChildren(...s.crosses.map(([x, y], c) => {
      const a = s.arms.find((a) => a.c === c)!;
      const ux = c < s.p.crosses ? 1 : a.dx + a.dy, uy = c < s.p.crosses ? -1 : a.dy - a.dx;
      const l = Math.hypot(ux, uy) || 1;
      const t = svg('text', { x: x + (ux / l) * 13 * unit(), y: y + (uy / l) * 13 * unit(), 'font-size': 13 * unit() });
      t.textContent = String(c + 1);
      return t;
    }));
    const live = options.interactive && !brussels.outcome(s);
    tips.replaceChildren(...(live ? s.arms.flatMap((a, i) => {
      if (a.used) return [];
      const [tx, ty] = armTip(a), r = 3 * unit();
      return [svg('rect', { x: tx - r, y: ty - r, width: r * 2, height: r * 2, 'data-arm': i })];
    }) : []));
  }
  applyBox();

  return {
    el,
    dispose: () => window.clearTimeout(fadeTimer),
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
      curves.replaceChildren(...s.curves.map((c, i) => svg('polyline', {
        points: c.join(' '),
        class: i === s.curves.length - 1 ? 'last' : '',
      })));
      arms.replaceChildren(...s.arms.map((a) => {
        const [tx, ty] = armTip(a);
        return svg('line', { x1: a.x, y1: a.y, x2: tx, y2: ty });
      }));
      paintDetails();
      clearDraft();
    },
  };
}
