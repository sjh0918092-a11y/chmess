// 문제집의 시험 장에 있는 게임들의 임시 화면. 도형만으로 그렸다. 런에 남기기로 한 게임만 전용 화면을 만든다.
import { branches, type BranchesParams, type BranchesState } from '../families/branches';
import { chocobar, type ChocobarMove, type ChocobarParams, type ChocobarState } from '../families/chocobar';
import { flips, type FlipsMove, type FlipsParams, type FlipsState } from '../families/flips';
import { heaps, type HeapsMove, type HeapsParams, type HeapsState } from '../families/heaps';
import { welter, type WelterParams } from '../families/welter';
import { h } from '../ui/dom';
import { CELL, PAD, box, createTokenView, frame, gem, strip, text } from './draftView';
import { svg } from './svg';
import type { BoardView, ViewOptions } from './types';

/** 추월: 한 줄의 말 */
export function createWelterView(p: WelterParams): BoardView {
  const { f, spots } = strip(p.length, 1, '한 줄로 된 판. 말을 누르고 갈 칸을 누릅니다.');
  // 짧은 판이 너무 커지지 않게 여섯 칸 폭으로 본다
  const short = Math.max(0, 6 - p.length) * CELL;
  f.root.setAttribute('viewBox', `${-short / 2} 0 ${p.length * CELL + 4 + short} ${CELL + PAD + 4}`);
  return createTokenView(welter, f, spots, (x, y) => [box(x - 5, y - 13, 10, 10), box(x - 8, y - 3, 16, 9), box(x - 12, y + 6, 24, 6)]);
}

/** 나누기: 덩어리를 한 줄로 이은 네모로 그린다. 네모 사이를 누르면 둘로 나누고, 네모를 누르면 거기부터 오른쪽을 덜어 낸다 */
export function createHeapsView(p: HeapsParams): BoardView {
  const S = 28, total = p.heaps.reduce((a, b) => a + b, 0), longest = Math.max(...p.heaps), COLS = Math.max(10, longest), ROWS = Math.max(p.heaps.length, 4), LINE = 46;
  const f = frame(COLS * S + 12, ROWS * LINE, `크기가 모두 ${total}인 덩어리. 네모 사이를 누르면 나눕니다.`);
  const pieces = f.layer('draft-pieces'), hits = f.layer('piece-hits');
  let state: HeapsState | null = null, over: HeapsMove | null = null, options: ViewOptions = { interactive: false };
  /** 덩어리마다 [왼쪽, 위]. 들어갈 수 있는 첫 줄에 놓는다 */
  const layout = (sizes: number[]) => {
    const used: number[] = [];
    return sizes.map((n): [number, number] => {
      let row = used.findIndex((u) => u + n * S <= COLS * S);
      if (row < 0) { row = used.length; used.push(0); }
      const x = used[row];
      used[row] += n * S + 18;
      return [x + 6, row * LINE + 10];
    });
  };
  const paint = () => {
    if (!state) return;
    const at = layout(state.heaps);
    pieces.replaceChildren(...state.heaps.flatMap((n, i) => {
      const [x, y] = at[i], cut = over?.heap === i ? over : null;
      const parts = Array.from({ length: n }, (_, k) => box(x + k * S + 1, y, S - 2, S - 2, cut?.take && k >= cut.at ? 'fallen' : ''));
      if (cut && !cut.take) parts.push(box(x + cut.at * S - 1, y - 7, 2, S + 12));
      if (state!.last.includes(i)) parts.push(box(x + S / 2 - 3, y + S / 2 - 4, 6, 6, 'light'));
      return parts;
    }));
  };
  return {
    el: f.el,
    update(raw, opts) {
      state = raw as HeapsState;
      options = opts;
      over = null;
      const at = layout(state.heaps), rows = Math.max(ROWS, ...at.map(([, y]) => Math.floor(y / LINE) + 1));
      f.root.setAttribute('viewBox', `0 0 ${COLS * S + 12} ${rows * LINE}`);
      // 네모 사이가 네모보다 위에 오게 나중에 넣는다
      const legal = opts.interactive ? heaps.moves(state).sort((a, b) => Number(b.take) - Number(a.take)) : [];
      hits.replaceChildren(...legal.map((m) => {
        const [x, y] = at[m.heap], r = m.take ? box(x + m.at * S, y - 4, S, S + 8, 'live') : box(x + m.at * S - 6, y - 8, 12, S + 14, 'live');
        r.addEventListener('pointerenter', () => { over = m; paint(); });
        r.addEventListener('pointerleave', () => { over = null; paint(); });
        r.addEventListener('click', () => options.onMove?.(m));
        return r;
      }));
      paint();
    },
  };
}

/** 뒤집기: 켜진 칸을 먼저 누르고, 함께 뒤집을 칸을 누른다. 세 칸까지 뒤집는 판은 고른 뒤 단추로 뒤집는다 */
export function createFlipsView(p: FlipsParams): BoardView {
  const wide = Math.max(p.cols, 6), W = wide * CELL + PAD + 4, left = p.rows > 1 ? PAD + (wide - p.cols) * CELL / 2 : (W - p.cols * CELL) / 2;
  const f = frame(W, p.rows * CELL + PAD + 4, '켜진 칸과 꺼진 칸이 있는 판. 켜진 칸을 누르고 함께 뒤집을 칸을 누릅니다.');
  const grid = f.layer('domino-grid'), pieces = f.layer('draft-pieces'), coords = f.layer('domino-coords'), hits = f.layer('piece-hits');
  const n = p.rows * p.cols, spot = (i: number): [number, number] => [left + (i % p.cols + 0.5) * CELL, 2 + (Math.floor(i / p.cols) + 0.5) * CELL];
  grid.append(box(left, 2, p.cols * CELL, p.rows * CELL, 'domino-frame'));
  for (let c = 1; c < p.cols; c++) grid.append(svg('line', { x1: left + c * CELL, y1: 2, x2: left + c * CELL, y2: 2 + p.rows * CELL }));
  for (let r = 1; r < p.rows; r++) grid.append(svg('line', { x1: left, y1: 2 + r * CELL, x2: left + p.cols * CELL, y2: 2 + r * CELL }));
  for (let c = 0; c < p.cols; c++) coords.append(text(left + (c + 0.5) * CELL, p.rows * CELL + 4 + PAD / 2, p.rows > 1 ? String.fromCharCode(97 + c) : String(c + 1)));
  if (p.rows > 1) for (let r = 0; r < p.rows; r++) coords.append(text(left - PAD / 2, 2 + (r + 0.5) * CELL, String(p.rows - r)));

  const confirm = h('button', { class: 'btn draft-flip', type: 'button', onclick: () => { const m = chosen(); if (m) options.onMove?.(m); } }, '뒤집기');
  if (p.rule === 'triple') f.el.append(confirm);

  let state: FlipsState | null = null, options: ViewOptions = { interactive: false }, legal: FlipsMove[] = [], head = -1, extra: number[] = [], over = -1;
  const headOf = (m: FlipsMove) => m[m.length - 1];
  const chosen = () => legal.find((m) => headOf(m) === head && m.join() === [...extra, head].sort((a, b) => a - b).join());
  /** 고른 칸이 있을 때 칸 i까지 누르면 두게 되는 수. 세 칸 판은 단추로만 둔다 */
  const upTo = (i: number) => (p.rule === 'triple' ? undefined : legal.find((m) => headOf(m) === head && m[0] === i));
  const paint = () => {
    if (!state) return;
    const mine = head < 0 ? [] : p.rule === 'triple' ? [...extra, head] : over >= 0 ? upTo(over) ?? [head] : [head];
    pieces.replaceChildren(...Array.from({ length: n }, (_, i) => {
      const [x, y] = spot(i), lit = state!.lit >> i & 1, parts: SVGElement[] = [];
      if (lit) parts.push(box(x - 12, y - 12, 24, 24));
      if (state!.last.includes(i)) parts.push(box(x - 3, y - 3, 6, 6, lit ? 'light' : ''));
      if (mine.includes(i)) parts.push(box(x - 16, y - 16, 32, 32, 'domino-preview visible'));
      return parts;
    }).flat());
    cells.forEach((r, i) => r.setAttribute('class', legal.some((m) => headOf(m) === i) || (head >= 0 && (p.rule === 'triple' ? i < head : !!upTo(i))) ? 'live' : ''));
    confirm.disabled = !chosen();
  };
  const press = (i: number) => {
    if (!legal.length) return;
    const move = head >= 0 ? upTo(i) : undefined;
    if (move) { options.onMove?.(move); return; }
    if (p.rule === 'triple' && head >= 0 && i < head) {
      if (extra.includes(i)) extra = extra.filter((x) => x !== i);
      else if (extra.length < 2) extra = [...extra, i];
    } else if (legal.some((m) => headOf(m) === i)) { head = head === i ? -1 : i; extra = []; }
    paint();
  };
  const cells = Array.from({ length: n }, (_, i) => {
    const [x, y] = spot(i), r = box(x - CELL / 2, y - CELL / 2, CELL, CELL);
    r.addEventListener('click', () => press(i));
    r.addEventListener('pointerenter', () => { over = i; paint(); });
    r.addEventListener('pointerleave', () => { over = -1; paint(); });
    return r;
  });
  hits.append(...cells);
  return {
    el: f.el,
    update(raw, opts) {
      state = raw as FlipsState;
      options = opts;
      legal = opts.interactive ? flips.moves(state) : [];
      head = -1; extra = [];
      paint();
    },
  };
}

/** 나뭇가지: 자리마다 보석이 놓인 나무. 보석을 누르면 그 보석부터 오른쪽 것까지 내려간다 */
export function createBranchesView(p: BranchesParams): BoardView {
  const GX = 96, GY = 76, EDGE = 48, GEM = 15, high = Math.max(...p.nodes.map(([, y]) => y)), wide = Math.max(...p.nodes.map(([x]) => x));
  // 작은 나무가 너무 커지지 않게 폭의 아래 끝을 정한다
  const W = Math.max(384, wide * GX + 2 * EDGE), left = (W - wide * GX) / 2;
  const f = frame(W, high * GY + 88, '보석이 놓인 나무. 보석을 누르면 바로 아래 자리로 내려갑니다.');
  const wires = f.layer('draft-wires'), nodes = f.layer('draft-nodes'), pieces = f.layer('draft-pieces'), coords = f.layer('domino-coords'), hits = f.layer('piece-hits');
  const spot = (i: number): [number, number] => [left + p.nodes[i][0] * GX, 40 + (high - p.nodes[i][1]) * GY];
  p.nodes.forEach((_, i) => {
    const [x, y] = spot(i);
    if (i) { const [a, b] = spot(p.parent[i]); wires.append(svg('line', { x1: x, y1: y + 6, x2: a + Math.sign(x - a) * 30, y2: b + 4 })); }
    nodes.append(box(x - 32, y + 2, 64, 7, i ? '' : 'draft-out'));
    coords.append(text(x + (i ? 42 : 0), y + (i ? 6 : 24), String(i)));
  });
  const at = (i: number, k: number): [number, number] => { const [x, y] = spot(i); return [x + (k % 4 - 1.5) * GEM, y - 6 - Math.floor(k / 4) * GEM]; };
  let state: BranchesState | null = null, over: [number, number] | null = null;
  const paint = () => {
    if (!state) return;
    const { gems, last } = state;
    pieces.replaceChildren(...gems.flatMap((n, i) => Array.from({ length: n }, (_, k) => {
      const [x, y] = at(i, k), parts: SVGElement[] = [gem(x, y, 7, over && over[0] === i && k >= over[1] ? 'aimed' : '')];
      if (last?.to === i && k >= n - last.count) parts.push(box(x - 2, y - 2, 4, 4, 'light'));
      return parts;
    }).flat()));
  };
  return {
    el: f.el,
    update(raw, opts) {
      state = raw as BranchesState;
      over = null;
      const live = opts.interactive && !branches.outcome(state);
      hits.replaceChildren(...(live ? state.gems.flatMap((n, from) => (from ? Array.from({ length: n }, (_, k) => {
        const [x, y] = at(from, k), r = box(x - GEM / 2, y - GEM / 2, GEM, GEM, 'live');
        r.addEventListener('pointerenter', () => { over = [from, k]; paint(); });
        r.addEventListener('pointerleave', () => { over = null; paint(); });
        r.addEventListener('click', () => opts.onMove?.({ from, count: n - k }));
        return r;
      }) : [])) : []));
      paint();
    },
  };
}

/** 초콜릿 자르기: 홈을 누르면 표시한 조각이 없는 쪽이 떨어진다 */
export function createChocobarView(p: ChocobarParams): BoardView {
  const W = Math.max(p.cols, 6) * CELL + 2 * PAD, left = (W - p.cols * CELL) / 2, H = p.rows * CELL + PAD + 8;
  const f = frame(W, H, '초콜릿. 홈을 누르면 그 자리에서 자릅니다.');
  const pieces = f.layer('draft-pieces'), coords = f.layer('domino-coords'), hits = f.layer('piece-hits');
  for (let c = 0; c < p.cols; c++) coords.append(text(left + (c + 0.5) * CELL, H - PAD / 2, String.fromCharCode(97 + c)));
  for (let r = 0; r < p.rows; r++) coords.append(text(left - PAD / 2, 4 + (r + 0.5) * CELL, String(p.rows - r)));
  let state: ChocobarState | null = null, over: ChocobarMove | null = null;
  const inside = (s: ChocobarState, r: number, c: number) => r >= s.top && r <= s.bottom && c >= s.left && c <= s.right;
  const paint = () => {
    if (!state) return;
    const s = state, after = over ? chocobar.play(s, over) : s, out: SVGElement[] = [];
    for (let r = s.top; r <= s.bottom; r++) for (let c = s.left; c <= s.right; c++) {
      const x = left + c * CELL, y = 4 + r * CELL;
      out.push(box(x + 1.5, y + 1.5, CELL - 3, CELL - 3, inside(after, r, c) ? '' : 'fallen'));
      if (r === p.mark[0] && c === p.mark[1]) out.push(gem(x + CELL / 2, y + CELL / 2, 11, 'light'));
    }
    pieces.replaceChildren(...out);
  };
  return {
    el: f.el,
    update(raw, opts) {
      state = raw as ChocobarState;
      over = null;
      const s = state;
      hits.replaceChildren(...(opts.interactive ? chocobar.moves(s).map((m) => {
        const r = m.axis === 'row'
          ? box(left + s.left * CELL, 4 + (m.at + 1) * CELL - 7, (s.right - s.left + 1) * CELL, 14, 'live')
          : box(left + (m.at + 1) * CELL - 7, 4 + s.top * CELL, 14, (s.bottom - s.top + 1) * CELL, 'live');
        r.addEventListener('pointerenter', () => { over = m; paint(); });
        r.addEventListener('pointerleave', () => { over = null; paint(); });
        r.addEventListener('click', () => opts.onMove?.(m));
        return r;
      }) : []));
      paint();
    },
  };
}
