import frogSprite from '../assets/frog.svg?sprite';
import toadSprite from '../assets/toad.svg?sprite';
import { toads, toadTarget, type ToadsState } from '../families/toads';
import { h } from '../ui/dom';
import { spriteInsidePath, spritePath } from './spritePath';
import { svg } from './svg';
import type { BoardView, ViewOptions } from './types';

const CELL = 40;
const PAD = 22;
/**
 * 움직임 애니메이션: 초당 약 30장으로 부드럽게 움직이되, 위치는 늘 정수(판 1단위 = 그림 1픽셀)로 맞춰 도트가 번지지 않게 한다.
 * 칸 단위 오프셋 [가로, 세로]를 도착 칸 기준으로 적는다. 한 칸은 낮게 살짝, 두 칸은 상대를 넘어 높이 뛴다.
 */
const FRAME_MS = 33;
const arc = (distance: number, height: number, ms: number): [number, number][] => {
  const n = Math.round(ms / FRAME_MS);
  return Array.from({ length: n - 1 }, (_, i) => {
    const t = (i + 1) / n;
    return [Math.round(-(1 - t) * distance), Math.round(-4 * height * t * (1 - t))];
  });
};
const HOP = arc(CELL, 3, 180);
const JUMP = arc(2 * CELL, 19, 300);
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** prev에서 한 수 만에 s가 되었으면 움직인 말의 출발 칸, 아니면 -1 (수순을 되돌릴 때는 움직이지 않는다) */
function movedFrom(prev: ToadsState | null, s: ToadsState): number {
  if (!prev || s.last < 0 || prev.turn === s.turn) return -1;
  return toads.moves(prev).find((m) => toadTarget(prev, m) === s.last && toads.play(prev, m).cells === s.cells) ?? -1;
}

/**
 * 개구리와 두꺼비 판. 선공은 개구리(채운 그림), 후공은 두꺼비(속이 빈 그림)다. 계열 안에서는 선공 말을 T로 적는다.
 * 두 그림 모두 오른쪽을 보고 그려져 있어 왼쪽으로 가는 두꺼비는 뒤집는다.
 * 움직일 수 있는 말에 마우스를 올리면 갈 칸을 점선으로 보여 주고, 누르면 움직인다.
 */
export function createToadsView(length: number): BoardView {
  const root = svg('svg', { viewBox: `-2 -2 ${length * CELL + 4} ${CELL + PAD + 4}`, class: 'toads-board', role: 'img',
    'aria-label': `한 줄 ${length}칸 판. 말을 누르면 앞으로 움직입니다.` });
  const grid = svg('g', { class: 'domino-grid' });
  grid.append(svg('rect', { x: 0, y: 0, width: length * CELL, height: CELL, class: 'domino-frame' }));
  for (let c = 1; c < length; c++) grid.append(svg('line', { x1: c * CELL, y1: 0, x2: c * CELL, y2: CELL }));
  const coords = svg('g', { class: 'domino-coords' });
  for (let c = 0; c < length; c++) {
    const t = svg('text', { x: c * CELL + CELL / 2, y: CELL + PAD / 2 + 2 });
    t.textContent = String.fromCharCode(97 + c);
    coords.append(t);
  }
  const pieces = svg('g', { class: 'domino-pieces' });
  const preview = svg('rect', { class: 'domino-preview', y: 4, width: CELL - 8, height: CELL - 8 });
  const hits = svg('g', { class: 'piece-hits' });
  root.append(grid, coords, pieces, preview, hits);
  const el = h('div', { class: 'toads-view' }, root);

  let state: ToadsState | null = null;
  let options: ViewOptions = { interactive: false };
  let timer = 0;
  /** 움직이는 중인 말: 도착 칸, 방향, 프레임, 지금 프레임. 같은 국면으로 다시 그려도 이어서 움직인다 */
  let anim: { to: number; dir: number; frames: [number, number][]; k: number } | null = null;
  let groups: (SVGGElement | null)[] = [];
  const paintFrame = () => {
    const g = anim && groups[anim.to];
    if (!anim || !g) return;
    if (anim.k >= anim.frames.length) { g.removeAttribute('transform'); anim = null; return; }
    const [dx, dy] = anim.frames[anim.k];
    if (g.nextSibling) pieces.append(g); // 뛰는 말이 넘는 말보다 앞에 보이도록 맨 위로
    g.setAttribute('transform', `translate(${dx * anim.dir} ${dy})`);
  };
  const tick = () => {
    if (!anim) return;
    anim.k++;
    paintFrame();
    if (anim) timer = window.setTimeout(tick, FRAME_MS);
  };
  const target = (i: number) => (state && options.interactive && !toads.outcome(state) ? toadTarget(state, i) : -1);
  const show = (i: number) => {
    const to = target(i);
    preview.setAttribute('class', `domino-preview${to >= 0 ? ' visible' : ''}`);
    if (to >= 0) preview.setAttribute('x', String(to * CELL + 4));
  };
  const cells = Array.from({ length }, (_, i) => {
    const r = svg('rect', { x: i * CELL, y: 0, width: CELL, height: CELL });
    r.addEventListener('pointerenter', () => show(i));
    r.addEventListener('pointerleave', () => show(-1));
    r.addEventListener('click', () => { if (target(i) >= 0) options.onMove?.(i); });
    return r;
  });
  hits.append(...cells);

  return {
    el,
    update(raw, opts) {
      const s = raw as ToadsState;
      // 같은 국면을 다시 그리면(봇 차례로 넘어갈 때 등) 움직이던 말을 그대로 이어 움직인다
      const same = state !== null && state.cells === s.cells && state.turn === s.turn;
      const from = same ? -1 : movedFrom(state, s);
      state = s;
      if (!same) {
        window.clearTimeout(timer);
        anim = from >= 0 && !reduceMotion()
          ? { to: s.last, dir: Math.sign(s.last - from), frames: Math.abs(s.last - from) === 2 ? JUMP : HOP, k: 0 }
          : null;
        if (anim) timer = window.setTimeout(tick, FRAME_MS);
      }
      options = opts;
      groups = [];
      pieces.replaceChildren(...[...s.cells].flatMap((c, i) => {
        if (c === '.') return [];
        const x = i * CELL, first = c === 'T';
        const g = svg('g', { class: first ? 'first' : 'second', 'aria-label': `${String.fromCharCode(97 + i)} ${first ? '개구리' : '두꺼비'}` });
        // 그림 한 칸 = 판 1단위. 30×30 그림을 40칸 가운데에 두고, 발이 칸 아래쪽에 오도록 조금 내린다
        const at = first ? `translate(${x + 5} 6)` : `translate(${x + 35} 6) scale(-1 1)`;
        // 속이 빈 두꺼비는 안쪽을 바탕색으로 막아, 뛰어넘을 때 뒤의 말이 비치지 않게 한다
        if (!first) g.append(svg('path', { d: spriteInsidePath(toadSprite), transform: at, class: 'sprite-inside' }));
        g.append(svg('path', { d: spritePath(first ? frogSprite : toadSprite), transform: at, class: 'sprite' }));
        // 마지막에 움직인 말: 머리 위의 빈자리에 점 하나. 그림을 가리지 않는다 (머리는 그림의 21번째 열)
        if (i === s.last) g.append(svg('rect', { x: first ? x + 25 : x + 13, y: 3, width: 3, height: 3, class: 'mark-on-white' }));
        groups[i] = g;
        return [g];
      }));
      cells.forEach((r, i) => r.setAttribute('class', target(i) >= 0 ? 'live' : ''));
      show(-1);
      // 한 칸은 낮게 살짝, 두 칸은 상대를 넘어 높이 뛴다. 오프셋은 도착 칸 기준이고 방향에 맞춰 뒤집는다
      paintFrame();
    },
  };
}
