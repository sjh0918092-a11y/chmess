import { chomp, chompBites, chompHas, chompPoison, type ChompState } from '../families/chomp';
import skullSprite from '../assets/skull.svg?sprite';
import { maskIcon } from '../ui/sprite';
import { createGridView } from './gridView';
import type { BoardView, ViewOptions } from './types';

const GAP = 3; // 조각 사이 틈(CSS px). 점선 테두리는 이 틈 안쪽에 붙는다.
const dashCache = new Map<string, string>();

/**
 * 먹힐 조각의 점선 테두리 그림. 물리 픽셀 정수 좌표로 그리고, 네 변 모두 양 끝이 선분이 되도록
 * 선분 간격을 고르게 나눠 모서리가 늘 ㄱ자로 맞물린다.
 */
function dashedFrame(width: number, height: number, dpr: number): string {
  const w = Math.round(width * dpr), hgt = Math.round(height * dpr);
  const key = `${w}x${hgt}`;
  let url = dashCache.get(key);
  if (url) return url;
  const t = Math.max(1, Math.round(GAP * dpr)); // 선 굵기 = 틈 굵기
  const dash = 2 * t;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = hgt;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  // 한 변의 선분 시작 위치들: 첫 선분은 0에서, 마지막 선분은 끝에서 끝나고 사이는 고르게
  const starts = (length: number) => {
    const n = Math.max(2, Math.round((length + dash) / (2 * dash)));
    return Array.from({ length: n }, (_, k) => Math.round((k * (length - dash)) / (n - 1)));
  };
  for (const x of starts(w)) { ctx.fillRect(x, 0, dash, t); ctx.fillRect(x, hgt - t, dash, t); }
  for (const y of starts(hgt)) { ctx.fillRect(0, y, t, dash); ctx.fillRect(w - t, y, t, dash); }
  url = `url(${canvas.toDataURL()})`;
  dashCache.set(key, url);
  return url;
}

/** 초콜릿 판: 남은 조각은 칠한 칸, 먹은 칸은 비움. 마우스를 올리면 함께 먹히는 조각을 표시한다. */
export function createChompView(rows: number, cols: number): BoardView {
  const view = createGridView(rows, cols, { raster: false });
  view.el.classList.add('chomp-view');
  const board = view.el.querySelector<HTMLElement>('.board')!;
  board.classList.add('chomp-board');
  board.querySelector('.grid-lines')?.remove();
  const blank = new Int8Array(rows * cols).fill(-1);
  const p = { rows, cols };
  const cells = () => [...view.el.querySelectorAll<HTMLButtonElement>('.cell')];
  // 해골은 칸의 90% 안에서 가장 큰 정수 배율로 (원본 한 칸 = 물리 픽셀 정수 배). 판 크기가 바뀌면 다시 그린다.
  let skullCell: HTMLButtonElement | null = null;
  let skullScale = 0;
  const drawSkull = () => {
    if (!skullCell) return;
    const dpr = window.devicePixelRatio || 1;
    const room = skullCell.clientWidth || 34;
    const scale = Math.max(1, Math.floor((room * 0.9 * dpr) / Math.max(skullSprite.width, skullSprite.height)));
    if (scale === skullScale && skullCell.querySelector('.chomp-skull')) return;
    skullScale = scale;
    skullCell.querySelector('.chomp-skull')?.remove();
    skullCell.append(maskIcon(skullSprite, (scale * skullSprite.width) / dpr, 'chomp-skull'));
  };
  const resize = new ResizeObserver(() => drawSkull());
  resize.observe(board);
  const showBite = (pick: number) => cells().forEach((cell, i) => {
    const bite = pick >= 0 && cell.classList.contains('piece') && chompBites(p, pick, i);
    cell.classList.toggle('bite', bite);
    if (!bite) return;
    const box = cell.getBoundingClientRect();
    const url = dashedFrame(box.width - 2 * GAP, box.height - 2 * GAP, window.devicePixelRatio || 1);
    cell.style.setProperty('--bite-frame', url);
  });
  return {
    el: view.el,
    dispose: () => { resize.disconnect(); view.dispose?.(); },
    update(raw, opts: ViewOptions) {
      const s = raw as ChompState;
      const finished = !!chomp.outcome(s);
      view.update({ p: { rows, cols, k: 1 }, cells: blank, turn: s.turn,
        winner: finished ? 1 - s.turn : -1, line: null }, { ...opts, animate: false });
      cells().forEach((cell, i) => {
        cell.replaceChildren();
        cell.className = 'cell chomp-cell';
        const has = chompHas(s, i);
        const labels = [chomp.label(s, i)];
        if (has) { cell.classList.add('piece'); labels.push('조각'); }
        if (i === chompPoison(p)) {
          cell.classList.add('poison');
          skullCell = has ? cell : null;
          skullScale = 0;
          drawSkull();
          labels.push('독');
        }
        cell.disabled = !opts.interactive || !has;
        cell.onpointerenter = () => { if (!cell.disabled) showBite(i); };
        cell.onpointerleave = () => showBite(-1);
        cell.setAttribute('aria-label', labels.join(' '));
      });
    },
  };
}
