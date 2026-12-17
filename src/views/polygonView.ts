import { canDraw, polygon, polygonMove, type PolygonState } from '../families/polygon';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

const NS = 'http://www.w3.org/2000/svg';
const SIZE = 480;
const R = 196;
/** 꼭짓점을 잡거나 놓을 때 이만큼 가까우면 그 꼭짓점으로 본다(판 좌표) */
const SNAP = 18;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/**
 * 다각형 자르기 판: 정n각형과 그은 대각선을 SVG로 그린다. 위쪽 꼭짓점이 1번이고 시계 방향으로 번호가 늘어난다.
 * 꼭짓점을 눌러 끌어서 다른 꼭짓점에 놓거나, 두 꼭짓점을 차례로 누르면 대각선을 긋는다.
 * 꼭짓점 하나를 고르면 그 꼭짓점과 이을 수 없는 꼭짓점을 흐리게 한다. 그을 수 없는 선은 잠깐 흐렸다 지운다.
 */
export function createPolygonView(n: number): BoardView {
  const pos = Array.from({ length: n }, (_, i): [number, number] => {
    const t = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [SIZE / 2 + R * Math.cos(t), SIZE / 2 + R * Math.sin(t)];
  });
  const root = svg('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, class: 'polygon-board', role: 'img',
    'aria-label': `정${n}각형 판. 꼭짓점을 끌어 다른 꼭짓점에 놓거나 두 꼭짓점을 차례로 누르면 대각선을 긋습니다.` });
  const outline = svg('polygon', { class: 'polygon-outline', points: pos.map((p) => p.join(',')).join(' ') });
  const diags = svg('g', { class: 'polygon-diags' });
  const draft = svg('line', { class: 'polygon-draft' });
  const labels = svg('g', { class: 'polygon-labels' });
  const dots = svg('g', { class: 'polygon-vertices' });
  root.append(outline, diags, draft, labels, dots);
  labels.append(...pos.map((_, i) => {
    const t = -Math.PI / 2 + (2 * Math.PI * i) / n;
    const label = svg('text', { x: SIZE / 2 + (R + 20) * Math.cos(t), y: SIZE / 2 + (R + 20) * Math.sin(t) });
    label.textContent = String(i + 1);
    return label;
  }));
  const vertexEls = pos.map(([x, y], i) => svg('rect', { x: x - 4, y: y - 4, width: 8, height: 8, 'data-v': i }));
  dots.append(...vertexEls);
  const el = h('div', { class: 'polygon-view' }, root);

  let state: PolygonState | null = null;
  let options: ViewOptions = { interactive: false };
  /** 끌고 있는 꼭짓점 */
  let dragging: { from: number; moved: boolean } | null = null;
  /** 눌러서 골라 둔 꼭짓점(두 번 눌러 긋기) */
  let selected = -1;
  let pointer: number | null = null;
  let fadeTimer = 0;

  const live = () => !!state && options.interactive && !polygon.outcome(state);
  const toBoard = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = root.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE];
  };
  const nearest = ([x, y]: [number, number]): number => {
    let best = -1, bd = SNAP;
    pos.forEach(([px, py], i) => {
      const d = Math.hypot(px - x, py - y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };
  const legal = (a: number, b: number) => !!state && a !== b && canDraw(state, Math.min(a, b), Math.max(a, b));
  const showDraft = (a: [number, number], b: [number, number], cls = '') => {
    window.clearTimeout(fadeTimer);
    draft.setAttribute('x1', String(a[0])); draft.setAttribute('y1', String(a[1]));
    draft.setAttribute('x2', String(b[0])); draft.setAttribute('y2', String(b[1]));
    draft.setAttribute('class', `polygon-draft visible${cls ? ` ${cls}` : ''}`);
  };
  const clearDraft = () => draft.setAttribute('class', 'polygon-draft');
  /** 고른 꼭짓점을 표시하고, 그 꼭짓점과 이을 수 없는 꼭짓점은 흐리게 한다 */
  const mark = (from: number, target = -1) => {
    vertexEls.forEach((v, i) => {
      v.classList.toggle('from', i === from);
      v.classList.toggle('blocked', from >= 0 && i !== from && !legal(from, i));
      v.classList.toggle('target', i === target);
    });
  };
  const reject = (a: number, b: number) => {
    showDraft(pos[a], pos[b], 'rejected');
    fadeTimer = window.setTimeout(clearDraft, 600);
  };
  /** a에서 b로 긋기를 시도한다. 그었으면 true */
  const attempt = (a: number, b: number): boolean => {
    selected = -1;
    mark(-1);
    if (legal(a, b)) { clearDraft(); options.onMove?.(polygonMove(a, b)); return true; }
    reject(a, b);
    return false;
  };

  root.addEventListener('pointerdown', (e) => {
    if (!live() || pointer !== null || e.button !== 0) return;
    const v = nearest(toBoard(e));
    if (v < 0) { selected = -1; mark(-1); clearDraft(); return; }
    e.preventDefault();
    if (selected >= 0 && v !== selected) { attempt(selected, v); return; }
    pointer = e.pointerId;
    root.setPointerCapture(e.pointerId);
    dragging = { from: v, moved: false };
    mark(v);
  });
  root.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer || !dragging) return;
    const p = toBoard(e);
    const to = nearest(p);
    if (to !== dragging.from) dragging.moved = true;
    if (!dragging.moved) return;
    const snap = to >= 0 && legal(dragging.from, to);
    showDraft(pos[dragging.from], snap ? pos[to] : p, snap ? 'snap' : '');
    mark(dragging.from, snap ? to : -1);
  });
  const release = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
    const d = dragging;
    dragging = null;
    if (!d || e.type === 'pointercancel') { selected = -1; mark(-1); clearDraft(); return; }
    const to = nearest(toBoard(e));
    if (to >= 0 && to !== d.from) { attempt(d.from, to); return; }
    clearDraft();
    // 끌지 않고 뗐으면 골라 두고, 다음에 누르는 꼭짓점과 잇는다. 같은 꼭짓점을 다시 누르면 고르기를 푼다.
    if (!d.moved && selected !== d.from) { selected = d.from; mark(d.from); }
    else { selected = -1; mark(-1); }
  };
  root.addEventListener('pointerup', release);
  root.addEventListener('pointercancel', release);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && selected >= 0) { selected = -1; mark(-1); }
  };
  window.addEventListener('keydown', onKey);

  return {
    el,
    dispose: () => { window.clearTimeout(fadeTimer); window.removeEventListener('keydown', onKey); },
    update(raw, opts) {
      const s = raw as PolygonState;
      state = s;
      options = opts;
      dragging = null;
      selected = -1;
      if (pointer !== null && root.hasPointerCapture(pointer)) root.releasePointerCapture(pointer);
      pointer = null;
      el.classList.toggle('interactive', live());
      diags.replaceChildren(...s.diags.map(([a, b], i) => svg('line', {
        x1: pos[a][0], y1: pos[a][1], x2: pos[b][0], y2: pos[b][1],
        class: i === s.diags.length - 1 ? 'last' : '',
      })));
      mark(-1);
      clearDraft();
    },
  };
}
