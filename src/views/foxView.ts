import foxSprite from '../assets/fox.svg?sprite';
import houndSprite from '../assets/hound.svg?sprite';
import { foxCell, foxhounds, type FoxMove, type FoxState } from '../families/foxhounds';
import { h } from '../ui/dom';
import { spriteInsidePath, spritePath } from './spritePath';
import { fitText, svg } from './svg';
import type { BoardView, ViewOptions } from './types';

const CELL = 40;
const PAD = 22;

/**
 * 판 크기와 상관없이 화면 픽셀로 크기를 정하는 네모 점. 길이 0인 선에 네모 끝을 달고, 굵기는 CSS에서 px로 준다.
 * 다른 판(격자판의 최근 수)과 같은 크기가 된다.
 */
const dot = (x: number, y: number, cls: string) => svg('path', { d: `M${x - 0.001} ${y}h0.002`, class: `fox-dot ${cls}` });

/**
 * 여우와 사냥개 판. 여우와 사냥개 모두 사용자가 그린 그림이다. 말이 다니지 않는 칸은 어둡게 칠한다.
 * 여우는 하나뿐이라 갈 칸을 바로 누른다. 사냥개는 말을 누르고 갈 칸을 누르며, 그 칸에 갈 수 있는 말이 하나면 칸만 눌러도 된다.
 */
export function createFoxView(size: number): BoardView {
  const S = size * CELL;
  const root = svg('svg', { viewBox: `${-PAD} -2 ${S + PAD + 2} ${S + PAD + 2}`, class: 'fox-board', role: 'img',
    'aria-label': `가로세로 ${size}칸 판. 말을 누르고 갈 칸을 누릅니다.` });
  fitText(root, PAD);
  const squares = svg('g', { class: 'fox-squares' });
  const coords = svg('g', { class: 'domino-coords' });
  const pieces = svg('g', { class: 'fox-pieces' });
  const marks = svg('g', { class: 'fox-marks' });
  const hits = svg('g', { class: 'piece-hits' });
  const xy = (i: number) => ({ x: (i % size) * CELL, y: Math.floor(i / size) * CELL });
  for (let i = 0; i < size * size; i++)
    if (!foxCell(size, i)) squares.append(svg('rect', { ...xy(i), width: CELL, height: CELL }));
  for (let i = 0; i < size; i++) {
    const col = svg('text', { x: i * CELL + CELL / 2, y: S + PAD / 2 }); col.textContent = String.fromCharCode(97 + i);
    const row = svg('text', { x: -PAD / 2, y: i * CELL + CELL / 2 }); row.textContent = String(size - i);
    coords.append(col, row);
  }
  // 판 테두리는 긋지 않는다. 체크무늬만으로 판의 끝이 보인다
  root.append(squares, coords, pieces, marks, hits);
  const el = h('div', { class: 'fox-view' }, root);

  let state: FoxState | null = null;
  let options: ViewOptions = { interactive: false };
  let legal: FoxMove[] = [];
  let selected = -1;

  const paintMarks = () => {
    const targets = legal.filter((m) => m.from === selected).map((m) => m.to);
    marks.replaceChildren(...targets.map((i) => {
      const { x, y } = xy(i);
      return dot(x + CELL / 2, y + CELL / 2, 'fox-target');
    }));
    if (selected >= 0 && state?.turn === 1) {
      const { x, y } = xy(selected);
      marks.append(svg('rect', { x: x + 2.5, y: y + 2.5, width: CELL - 5, height: CELL - 5, class: 'domino-preview visible' }));
    }
    cells.forEach((r, i) => r.setAttribute('class', legal.some((m) => m.from === i || m.to === i) ? 'live' : ''));
  };
  const press = (i: number) => {
    if (!state || !legal.length) return;
    const into = legal.filter((m) => m.to === i);
    const move = into.find((m) => m.from === selected) ?? (into.length === 1 ? into[0] : undefined);
    if (move) { options.onMove?.(move); return; }
    if (state.turn === 1) { selected = legal.some((m) => m.from === i) && selected !== i ? i : -1; paintMarks(); }
  };
  const cells = Array.from({ length: size * size }, (_, i) => {
    const r = svg('rect', { ...xy(i), width: CELL, height: CELL });
    r.addEventListener('click', () => press(i));
    return r;
  });
  hits.append(...cells);

  return {
    el,
    update(raw, opts) {
      const s = raw as FoxState;
      state = s;
      options = opts;
      legal = opts.interactive && !foxhounds.outcome(s) ? foxhounds.moves(s) : [];
      selected = legal.length && s.turn === 0 ? s.fox : -1;
      pieces.replaceChildren(...[s.fox, ...s.hounds].flatMap((i, k) => {
        const { x, y } = xy(i);
        // 사용자가 그린 30×30 그림. 여우는 채운 그림, 사냥개는 속이 빈 그림이라 안쪽을 밝은색으로 채운다
        // 최근 수는 머리(여우는 귀) 위 점으로 표시한다
        const fox = k === 0;
        const g = svg('g', { 'aria-label': fox ? '여우' : '사냥개' });
        const at = `translate(${x + 5} ${y + 5})`;
        // 꼬리와 몸 사이 틈(그림의 25, 13)은 선으로 막혀 있어도 비워 둔다
        if (!fox) g.append(svg('path', { d: spriteInsidePath(houndSprite, [[25, 13]]), transform: at, class: 'sprite-inside' }));
        g.append(svg('path', { d: spritePath(fox ? foxSprite : houndSprite), transform: at, class: 'sprite' }));
        // 몸의 빈 곳(여우는 그림의 15, 15, 사냥개는 목 19, 17)에 속이 빈 네모를 찍는다. 갈 수 있는 칸의 꽉 찬 점과 헷갈리지 않게 한다
        // 큰 네모 위에 몸 색의 작은 네모를 겹쳐 테두리만 남긴다. 여우는 밝은 테두리, 사냥개는 먹색 테두리
        const [mx, my] = fox ? [x + 20, y + 20] : [x + 24, y + 22];
        if (i === s.last) g.append(dot(mx, my, fox ? 'fox-last ring on-black' : 'fox-last ring'), dot(mx, my, fox ? 'fox-last hole' : 'fox-last hole on-black'));
        return [g];
      }));
      paintMarks();
    },
  };
}
