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
  el.append(root);

  let state: BrusselsState | null = null;
  let options: ViewOptions = { interactive: false };
  let drawing: { from: number; pts: [number, number][] } | null = null;
  let fadeTimer = 0;

  const toBoard = (e: PointerEvent): [number, number] => {
    const r = root.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE];
  };
  /** 가장 가까운 빈 팔 끝 */
  const nearestTip = (x: number, y: number, except = -1): number => {
    if (!state) return -1;
    let best = -1, bd = SNAP;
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

  root.addEventListener('pointerdown', (e) => {
    if (!state || !options.interactive || brussels.outcome(state)) return;
    const [x, y] = toBoard(e);
    const from = nearestTip(x, y);
    if (from < 0) return;
    e.preventDefault();
    window.clearTimeout(fadeTimer);
    root.setPointerCapture(e.pointerId);
    drawing = { from, pts: [armTip(state.arms[from])] };
    showDraft(drawing.pts);
    markTarget(from);
  });
  root.addEventListener('pointermove', (e) => {
    if (!drawing || !state) return;
    const p = toBoard(e);
    const last = drawing.pts[drawing.pts.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2) drawing.pts.push(p);
    showDraft([...drawing.pts, p]);
    markTarget(nearestTip(p[0], p[1], drawing.from));
  });
  const finish = (e: PointerEvent) => {
    if (!drawing || !state) return;
    const { from, pts } = drawing;
    drawing = null;
    markTarget(-1);
    const [x, y] = toBoard(e);
    const to = nearestTip(x, y, from);
    if (to < 0) { clearDraft(); return; }
    // 팔 끝 언저리에서 그린 점은 버린다(선은 팔 끝에서 곧게 나간다)
    const A = armTip(state.arms[from]), B = armTip(state.arms[to]);
    const mid = pts.filter((p) => Math.hypot(p[0] - A[0], p[1] - A[1]) > 11 && Math.hypot(p[0] - B[0], p[1] - B[1]) > 11);
    const path = simplify(mid, 1.5).flatMap(([px, py]) => [Math.round(px), Math.round(py)]);
    const m: BrusselsMove = { a: from, b: to, path };
    if (brussels.isLegal(state, m)) { clearDraft(); options.onMove?.(m); return; }
    // 그을 수 없는 선: 잠깐 흐리게 보여 주고 지운다
    showDraft([A, ...mid, B], 'rejected');
    fadeTimer = window.setTimeout(clearDraft, 600);
  };
  root.addEventListener('pointerup', finish);
  root.addEventListener('pointercancel', () => { drawing = null; markTarget(-1); clearDraft(); });

  return {
    el,
    dispose: () => window.clearTimeout(fadeTimer),
    update(raw, opts) {
      const s = raw as BrusselsState;
      state = s;
      options = opts;
      drawing = null;
      const live = opts.interactive && !brussels.outcome(s);
      el.classList.toggle('interactive', live);
      curves.replaceChildren(...s.curves.map((c, i) => svg('polyline', {
        points: c.map((v) => v.toFixed(1)).join(' '),
        class: i === s.curves.length - 1 ? 'last' : '',
      })));
      arms.replaceChildren(...s.arms.map((a) => {
        const [tx, ty] = armTip(a);
        return svg('line', { x1: a.x.toFixed(1), y1: a.y.toFixed(1), x2: tx.toFixed(1), y2: ty.toFixed(1) });
      }));
      // 십자 번호: 팔과 팔 사이(대각선 쪽)에 적는다
      labels.replaceChildren(...s.crosses.map(([x, y], c) => {
        const own = s.arms.filter((a) => a.c === c);
        const a = own[0];
        // 처음 십자는 팔이 위·오른쪽·아래·왼쪽이라 오른쪽 위 칸, 새 십자는 팔과 선 사이
        const ux = c < s.p.crosses ? 1 : a.dx + a.dy, uy = c < s.p.crosses ? -1 : a.dy - a.dx;
        const l = Math.hypot(ux, uy) || 1;
        const t = svg('text', { x: (x + (ux / l) * 13).toFixed(1), y: (y + (uy / l) * 13).toFixed(1) });
        t.textContent = String(c + 1);
        return t;
      }));
      tips.replaceChildren(...(live ? s.arms.flatMap((a, i) => {
        if (a.used) return [];
        const [tx, ty] = armTip(a);
        return [svg('rect', { x: (tx - 3).toFixed(1), y: (ty - 3).toFixed(1), width: 6, height: 6, 'data-arm': i })];
      }) : []));
      clearDraft();
    },
  };
}
