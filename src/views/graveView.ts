// 매장(가로 세로 도미노) 화면: 묘지에 관을 묻는다. 선공의 관은 검고, 후공의 관은 희다.
import coffinUrl from '../assets/coffin.png';
import { canPlace, cellLabel, domineering, isHorizontal, partner, type DomineeringParams, type DomineeringState } from '../families/domineering';
import { h } from '../ui/dom';
import { recolorSheet } from '../ui/recolorSheet';
import { svg } from './svg';
import type { BoardView, ViewOptions } from './types';

/** 관 그림이 64×128이라 한 칸은 64, 관 하나가 두 칸이다. 판의 1단위가 그림의 한 픽셀이다. */
const CELL = 64;
/** 왼쪽·아래 좌표 글자 자리 */
const PAD = 22;
/** 풀포기 한 종류의 점 자리 */
const TUFT = 'M0 1h1v2h-1zM2 0h1v3h-1zM4 1h1v2h-1z';

/** 칸마다 자리가 조금씩 다른 풀포기. 칸 번호로 정하므로 늘 같다. */
function tufts(cells: number, cols: number) {
  return Array.from({ length: cells * 3 }, (_, i) => {
    const cell = Math.floor(i / 3), seed = (i * 7919 + 131) % 9973;
    const x = (cell % cols) * CELL + 8 + seed % 44, y = Math.floor(cell / cols) * CELL + 8 + (i % 3) * 18 + seed % 11;
    return svg('path', { d: TUFT, transform: `translate(${x} ${y})` });
  });
}

/**
 * 칸에 마우스를 올리면 차례인 쪽이 그 칸을 덮어 묻을 수 있는 자리를 점선으로 보여 주고, 누르면 묻는다.
 * 가로는 올린 칸과 오른쪽 칸을 먼저, 안 되면 왼쪽 칸과 덮는다. 세로는 아래쪽 칸을 먼저, 안 되면 위쪽 칸과 덮는다.
 */
export function createGraveView(params: DomineeringParams): BoardView {
  const { rows, cols } = params;
  const W = cols * CELL, H = rows * CELL;
  // 테두리 선이 잘리지 않게 위와 오른쪽에 1을 더 둔다.
  const VIEW_W = PAD + W + 1, VIEW_H = H + PAD + 1;
  const root = svg('svg', { viewBox: `${-PAD} -1 ${VIEW_W} ${VIEW_H}`, class: 'grave-board', role: 'img',
    'aria-label': `가로 ${cols}칸, 세로 ${rows}칸 묘지. 칸을 누르면 그 칸을 덮는 관을 묻습니다.` });
  const ground = svg('g', { class: 'grave-ground' });
  ground.append(...tufts(rows * cols, cols));
  for (let c = 1; c < cols; c++) ground.append(svg('rect', { x: c * CELL, y: 0, width: 1, height: H }));
  for (let r = 1; r < rows; r++) ground.append(svg('rect', { x: 0, y: r * CELL, width: W, height: 1 }));
  const frame = svg('path', { class: 'grave-frame', d: `M-1 -1H${W + 1}V${H + 1}H-1zM1 1V${H - 1}H${W - 1}V1z`, 'fill-rule': 'evenodd' });
  const coords = svg('g', { class: 'domino-coords' });
  for (let c = 0; c < cols; c++) {
    const t = svg('text', { x: c * CELL + CELL / 2, y: H + PAD / 2 + 2 }); t.textContent = String.fromCharCode(97 + c); coords.append(t);
  }
  for (let r = 0; r < rows; r++) {
    const t = svg('text', { x: -PAD / 2, y: r * CELL + CELL / 2 }); t.textContent = String(rows - r); coords.append(t);
  }
  const pits = svg('g', { class: 'grave-pits' });
  const seams = svg('g', { class: 'grave-seams' });
  const graves = svg('g', { class: 'graves' });
  const preview = svg('rect', { class: 'domino-preview' });
  // 구덩이가 칸을 꽉 채우므로 판 테두리는 그 위에 그린다.
  root.append(ground, pits, seams, graves, frame, coords, preview);
  const sizer = h('div', { class: 'grave-sizer', 'aria-hidden': 'true' });
  const el = h('div', { class: 'grave-view' }, sizer, root);
  /** 검은 관, 흰 관 */
  let coffins: string[] = [];
  let disposed = false;

  let state: DomineeringState | null = null;
  let options: ViewOptions = { interactive: false };
  let hover = -1;

  const rectOf = (m: number, by: 0 | 1, inset: number) => {
    const x = (m % cols) * CELL, y = Math.floor(m / cols) * CELL, across = isHorizontal(params, by);
    return { x: x + inset, y: y + inset, width: (across ? 2 * CELL : CELL) - 2 * inset, height: (across ? CELL : 2 * CELL) - 2 * inset };
  };
  const live = () => !!state && options.interactive && !domineering.outcome(state);
  /** 칸 c를 덮는, 지금 묻을 수 있는 관 */
  const moveAt = (c: number): number => {
    if (!state || c < 0) return -1;
    const other = isHorizontal(params, state.turn) ? (c % cols > 0 ? c - 1 : -1) : c - cols;
    if (canPlace(state, c)) return c;
    return other >= 0 && canPlace(state, other) ? other : -1;
  };
  const cellAt = (e: PointerEvent): number => {
    const r = root.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * VIEW_W - PAD, y = ((e.clientY - r.top) / r.height) * VIEW_H - 1;
    if (x < 0 || y < 0 || x >= W || y >= H) return -1;
    return Math.floor(y / CELL) * cols + Math.floor(x / CELL);
  };
  const showPreview = () => {
    const m = live() ? moveAt(hover) : -1;
    el.classList.toggle('can-place', m >= 0);
    if (m < 0 || !state) { preview.setAttribute('class', 'domino-preview'); return; }
    for (const [k, v] of Object.entries(rectOf(m, state.turn, 3))) preview.setAttribute(k, String(v));
    preview.setAttribute('class', `domino-preview visible ${state.turn === 0 ? 'first' : 'second'}`);
    preview.setAttribute('aria-label', domineering.label(state, m));
  };
  root.addEventListener('pointermove', (e) => { hover = cellAt(e); showPreview(); });
  root.addEventListener('pointerleave', () => { hover = -1; showPreview(); });
  root.addEventListener('click', (e) => {
    if (!live()) return;
    const m = moveAt(cellAt(e as PointerEvent));
    if (m >= 0) options.onMove?.(m);
  });

  /**
   * 관이 놓인 자리의 둘레는 모두 바탕색으로 비운다. 어두운 칸끼리는 금으로 나뉘고,
   * 빈칸 쪽에는 어두운 경계선이 남지 않아 가장자리가 금과 한 줄로 이어진다.
   */
  function drawSeams() {
    const { p, pieces } = state!;
    const owner = new Map<number, number>();
    pieces.forEach(([m, by], i) => { owner.set(m, i); owner.set(partner(p, by, m), i); });
    const split = (a: number, b: number) => owner.get(a) !== owner.get(b);
    seams.replaceChildren();
    for (let i = 0; i < rows * cols; i++) {
      const c = i % cols, r = Math.floor(i / cols);
      if (c > 0 && split(i - 1, i)) seams.append(svg('rect', { x: c * CELL, y: r * CELL, width: 1, height: CELL }));
      if (r > 0 && split(i - cols, i)) seams.append(svg('rect', { x: c * CELL, y: r * CELL, width: CELL, height: 1 }));
    }
  }

  function drawGraves() {
    if (!state) return;
    const { p, pieces } = state;
    pits.replaceChildren(...pieces.map(([m, by]) => svg('rect', rectOf(m, by, 0))));
    drawSeams();
    graves.replaceChildren(...pieces.map(([m, by], i) => {
      const pit = rectOf(m, by, 0), across = isHorizontal(p, by);
      const x = (m % cols) * CELL, y = Math.floor(m / cols) * CELL;
      const g = svg('g', { class: by === 0 ? 'first' : 'second' });
      // 가로 관은 돌리지 않고 가로·세로 축을 맞바꾼다. 그래야 그림자가 세로 관처럼 오른쪽 아래에 진다.
      if (coffins[by]) g.append(svg('image', {
        href: coffins[by], width: CELL, height: CELL * 2, transform: across ? `matrix(0 1 1 0 ${x} ${y})` : `translate(${x} ${y})`,
      }));
      if (i === pieces.length - 1) g.append(svg('rect', { x: pit.x + pit.width / 2 - 4, y: pit.y + pit.height / 2 - 4, width: 8, height: 8, class: 'mark' }));
      g.setAttribute('aria-label', `${cellLabel(p, m)}·${cellLabel(p, partner(p, by, m))} ${across ? '가로' : '세로'}`);
      return g;
    }));
  }

  /** 그림 한 픽셀이 물리 픽셀에 정확히 놓이게 한다. 1배도 넘치는 좁은 창에서만 줄인다. */
  function resize() {
    if (disposed) return;
    const dpr = window.devicePixelRatio || 1, room = sizer.clientWidth * dpr;
    const fit = Math.min(room / VIEW_W, room / VIEW_H);
    if (!fit) return;
    const scale = fit < 1 ? fit : Math.floor(fit);
    root.style.width = `${VIEW_W * scale / dpr}px`; root.style.height = `${VIEW_H * scale / dpr}px`;
    align();
  }
  function align() {
    if (disposed) return;
    root.style.left = root.style.top = '0px';
    const dpr = window.devicePixelRatio || 1, rect = root.getBoundingClientRect();
    const x = rect.left + window.scrollX, y = rect.top + window.scrollY;
    root.style.left = `${Math.round(x * dpr) / dpr - x}px`;
    root.style.top = `${Math.round(y * dpr) / dpr - y}px`;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(sizer);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', align, true);
  void recolorSheet(coffinUrl, '--light').then(sheet => {
    if (disposed) return;
    coffins = [0, 1].map(i => {
      const one = h('canvas', { width: CELL, height: CELL * 2 });
      one.getContext('2d')!.drawImage(sheet, -i * CELL, 0);
      return one.toDataURL();
    });
    el.dataset.loaded = 'true';
    drawGraves();
  }).catch(() => {
    if (!disposed) el.append(h('p', { role: 'alert' }, '관을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'));
  });

  return {
    el,
    update(raw, opts) {
      state = raw as DomineeringState;
      options = opts;
      el.classList.toggle('interactive', live());
      drawGraves();
      showPreview();
    },
    dispose() {
      disposed = true; observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', align, true);
    },
  };
}
