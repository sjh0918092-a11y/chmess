import { canCut, grounded, hackenbush, type HackenbushState } from '../families/hackenbush';
import { h } from '../ui/dom';
import { svg } from './svg';
import type { BoardView, ViewOptions } from './types';

const UNIT = 60;
const PAD = 30;

/**
 * 나무 베기 판: 땅 선 위에 가지를 그린다. 가지마다 번호를 붙이고(기보 표기), 잘라도 번호는 그대로 둔다.
 * 주인이 있는 판에서는 선공의 가지를 검게, 후공의 가지를 속이 빈 흰 가지로 그린다.
 * 가지에 마우스를 올리면 그 가지와 함께 떨어질 가지를 점선으로 보여 주고, 누르면 자른다.
 */
export function createHackenbushView(params: HackenbushState['p']): BoardView {
  const xs = params.nodes.map(([x]) => x), ys = params.nodes.map(([, y]) => y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), maxY = Math.max(...ys);
  const W = (maxX - minX) * UNIT + 2 * PAD, H = maxY * UNIT + 2 * PAD;
  const at = (i: number): [number, number] => [(params.nodes[i][0] - minX) * UNIT + PAD, (maxY - params.nodes[i][1]) * UNIT + PAD];
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'hack-board', role: 'img',
    'aria-label': '나무 베기 판. 가지를 누르면 자릅니다.' });
  const ground = svg('line', { x1: 0, y1: maxY * UNIT + PAD, x2: W, y2: maxY * UNIT + PAD, class: 'hack-ground' });
  const branches = svg('g', { class: 'hack-branches' });
  const joints = svg('g', { class: 'hack-joints' });
  const labels = svg('g', { class: 'hack-labels' });
  const hits = svg('g', { class: 'hack-hits' });
  root.append(ground, branches, joints, labels, hits);
  const el = h('div', { class: 'hack-view' }, root);

  const lines = params.edges.map(([a, b]) => {
    const [x1, y1] = at(a), [x2, y2] = at(b);
    return svg('line', { x1, y1, x2, y2 });
  });
  // 주인이 있는 가지는 굵게 긋고, 후공의 가지는 바탕색 선을 겹쳐 속을 비운다
  const cores = params.edges.map(([a, b], i) => {
    if (params.owners?.[i] !== 1) return null;
    const [x1, y1] = at(a), [x2, y2] = at(b);
    return svg('line', { x1, y1, x2, y2 });
  });
  if (params.owners) el.classList.add('owned');
  lines.forEach((l, i) => { branches.append(l); if (cores[i]) branches.append(cores[i]!); });
  const nums = params.edges.map(([a, b], i) => {
    const [x1, y1] = at(a), [x2, y2] = at(b);
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const gap = params.owners ? 17 : 11;
    // 가지의 가운데에서 옆으로 비켜 적는다
    const t = svg('text', { x: (x1 + x2) / 2 + ((y2 - y1) / len) * gap, y: (y1 + y2) / 2 - ((x2 - x1) / len) * gap });
    t.textContent = String(i + 1);
    return t;
  });
  labels.append(...nums);
  const dots = params.nodes.map((_, i) => {
    const [x, y] = at(i);
    return svg('rect', { x: x - 3, y: y - 3, width: 6, height: 6 });
  });
  joints.append(...dots);
  const hitLines = params.edges.map(([a, b], i) => {
    const [x1, y1] = at(a), [x2, y2] = at(b);
    const l = svg('line', { x1, y1, x2, y2, 'data-edge': i });
    l.addEventListener('pointerenter', () => { hover = i; paint(); });
    l.addEventListener('pointerleave', () => { if (hover === i) { hover = -1; paint(); } });
    l.addEventListener('click', () => { if (live() && state && canCut(state, i)) options.onMove?.(i); });
    return l;
  });
  hits.append(...hitLines);

  let state: HackenbushState | null = null;
  let options: ViewOptions = { interactive: false };
  let hover = -1;
  const live = () => !!state && options.interactive && !hackenbush.outcome(state);

  function paint() {
    if (!state) return;
    const s = state;
    const cutting = live() && hover >= 0 && canCut(s, hover) ? hover : -1;
    const after = cutting >= 0 ? grounded(s.p, s.alive & ~(1 << cutting)) : s.alive;
    lines.forEach((l, i) => {
      const alive = !!(s.alive >> i & 1);
      l.setAttribute('class', !alive ? 'gone' : i === cutting ? 'cut' : !(after >> i & 1) ? 'falling' : '');
      cores[i]?.setAttribute('class', alive ? 'core' : 'gone');
      nums[i].setAttribute('class', alive ? '' : 'gone');
      hitLines[i].setAttribute('class', live() && canCut(s, i) ? 'live' : '');
    });
    // 남은 가지가 하나도 닿지 않는 꼭짓점(땅 제외)은 숨긴다
    dots.forEach((d, i) => {
      const on = params.nodes[i][1] > 0 && params.edges.some(([a, b], e) => (s.alive >> e & 1) && (a === i || b === i));
      d.setAttribute('class', on ? '' : 'gone');
    });
  }

  return {
    el,
    update(raw, opts) {
      state = raw as HackenbushState;
      options = opts;
      hover = -1;
      el.classList.toggle('interactive', live());
      paint();
    },
  };
}
