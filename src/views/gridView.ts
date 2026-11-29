// 격자에 돌을 놓는 계열(n목 등)의 공용 판 화면.
import type { NmokState } from '../families/nmok';
import { cellName } from '../families/nmok';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

export function createGridView(rows: number, cols: number): BoardView {
  const el = h('div', { class: 'board', role: 'grid', style: `--rows:${rows};--cols:${cols}` });
  // 판 테두리 없이 안쪽 선만 긋는 # 모양 격자
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'grid-lines');
  svg.setAttribute('viewBox', `0 0 ${cols} ${rows}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const inset = 0.04;
  const addLine = (x1: number, y1: number, x2: number, y2: number) => {
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', String(x1)); l.setAttribute('y1', String(y1));
    l.setAttribute('x2', String(x2)); l.setAttribute('y2', String(y2));
    l.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.append(l);
  };
  for (let c = 1; c < cols; c++) addLine(c, inset, c, rows - inset);
  for (let r = 1; r < rows; r++) addLine(inset, r, cols - inset, r);
  el.append(svg);
  // 열 좌표 (a, b, c …)
  const coords = h('div', { class: 'coords', 'aria-hidden': 'true' });
  for (let c = 0; c < cols; c++) coords.append(h('span', {}, String.fromCharCode(97 + c)));
  // 행 좌표 (위에서부터 rows … 1)
  const rcoords = h('div', { class: 'rcoords', 'aria-hidden': 'true' });
  for (let r = 0; r < rows; r++) rcoords.append(h('span', {}, String(rows - r)));
  const wrap = h('div', { class: 'board-box', style: `--rows:${rows};--cols:${cols}` }, rcoords, el, h('span', {}), coords);
  const cells: HTMLButtonElement[] = [];
  let handler: ((m: unknown) => void) | undefined;
  for (let i = 0; i < rows * cols; i++) {
    const b = h('button', { class: 'cell', type: 'button', role: 'gridcell' });
    b.addEventListener('click', () => { if (!b.disabled && handler) handler(i); });
    cells.push(b);
    el.append(b);
  }

  return {
    el: wrap,
    update(raw, opts: ViewOptions) {
      const s = raw as NmokState;
      handler = opts.onMove;
      const fx = opts.effect;
      const placed = new Set(fx?.placed ?? []);
      const captured = new Set(fx?.captured ?? []);
      const line = new Set(fx?.line ?? []);
      const hl = new Set((opts.highlight ?? []) as number[]);
      el.classList.toggle('interactive', opts.interactive);
      el.dataset.turn = String(s.turn);
      cells.forEach((b, i) => {
        const v = s.cells[i];
        const empty = v < 0;
        b.disabled = !(opts.interactive && empty && s.winner < 0);
        b.className = 'cell';
        if (placed.has(i)) b.classList.add('last');
        if (line.has(i)) b.classList.add('in-line');
        if (hl.has(i)) b.classList.add('key');
        b.replaceChildren();
        const name = cellName(s.p, i);
        if (!empty) {
          b.append(h('span', { class: `stone ${v === 0 ? 'black' : 'white'}${opts.animate && placed.has(i) ? ' pop' : ''}` }));
          b.setAttribute('aria-label', `${name} ${v === 0 ? '선공' : '후공'}`);
        } else {
          if (opts.animate && captured.has(i)) {
            // 잡힌 돌: 직전 주인은 지금 둘 차례인 쪽
            b.append(h('span', { class: `stone ${s.turn === 0 ? 'black' : 'white'} vanish` }));
          }
          b.append(h('span', { class: `stone ghost ${s.turn === 0 ? 'black' : 'white'}` }));
          b.setAttribute('aria-label', `${name} 빈칸`);
        }
      });
    },
  };
}
