import { chomp, chompBites, chompHas, chompPoison, type ChompState } from '../families/chomp';
import { createChocolateBoard } from '../ui/chocolateBoard';
import { ditherResize } from '../ui/ditherResize';
import { loadSkull } from '../ui/skullParts';
import { JAW_PARTS, SKULL_SIZE, skullLayout } from '../ui/skullPartsLayout';
import { createGridView } from './gridView';
import type { BoardView, ViewOptions } from './types';

const GAP = 3; // 조각 사이 틈(CSS px). 점선 테두리는 이 틈 안쪽에 붙는다.
const SKULL_ROOM = 0.54; // 칸에서 해골이 차지하는 비율. 빗면을 덮지 않게 윗면 안에 넣는다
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

const rgb = (name: string): [number, number, number] => {
  const n = parseInt(getComputedStyle(document.documentElement).getPropertyValue(name).trim().slice(1), 16);
  return [n >> 16, n >> 8 & 255, n & 255];
};

/** 발치의 해골에서 아래턱을 뗀 머리. 둘레의 빈 곳은 잘라 낸다. */
async function loadCranium(): Promise<HTMLCanvasElement> {
  const pose = { hidden: JAW_PARTS };
  const parts = skullLayout(pose);
  const left = Math.min(...parts.map(p => p.x)), top = Math.min(...parts.map(p => p.y));
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(SKULL_SIZE, Math.max(...parts.map(p => p.x + p.w))) - left;
  canvas.height = Math.min(SKULL_SIZE, Math.max(...parts.map(p => p.y + p.h))) - top;
  (await loadSkull('--light')).draw(canvas.getContext('2d')!, -left, -top, 1, pose);
  return canvas;
}

/** 초콜릿 판: 남은 조각은 칠한 칸, 먹은 칸은 비움. 마우스를 올리면 함께 먹히는 조각을 표시한다. */
export function createChompView(rows: number, cols: number): BoardView {
  const view = createGridView(rows, cols, { raster: false });
  view.el.classList.add('chomp-view');
  const board = view.el.querySelector<HTMLElement>('.board')!;
  board.classList.add('chomp-board');
  board.querySelector('.grid-lines')?.remove();
  const chocolate = createChocolateBoard(board, rows, cols);
  const blank = new Int8Array(rows * cols).fill(-1);
  const p = { rows, cols };
  const cells = () => [...view.el.querySelectorAll<HTMLButtonElement>('.cell')];
  // 해골은 칸의 SKULL_ROOM 안에 맞춘다. 판 크기가 바뀌면 그 크기에서 점무늬를 다시 찍는다.
  let skullCell: HTMLButtonElement | null = null;
  let cranium: HTMLCanvasElement | null = null;
  let skull: HTMLCanvasElement | null = null;
  let disposed = false;
  const drawSkull = () => {
    if (!skullCell || !cranium) return;
    const dpr = window.devicePixelRatio || 1;
    const room = (skullCell.clientWidth || 34) * dpr * SKULL_ROOM;
    const fit = Math.min(room / cranium.width, room / cranium.height);
    // 원본보다 작으면 점무늬를 다시 찍고, 크면 정수 배로만 키운다
    const scale = Math.max(1, Math.floor(fit));
    const height = fit < 1 ? Math.max(1, Math.round(cranium.height * fit)) : cranium.height;
    if (skull?.height !== height) {
      skull?.remove();
      skull = ditherResize(cranium, height, rgb('--light'), rgb('--ink'));
      skull.className = 'chomp-skull';
      skull.setAttribute('aria-hidden', 'true');
    }
    skull.style.width = `${skull.width * scale / dpr}px`;
    skull.style.height = `${skull.height * scale / dpr}px`;
    if (skull.parentElement !== skullCell) skullCell.append(skull);
    // 물리 픽셀에 맞춰 놓아야 점이 뭉개지지 않는다
    const box = skullCell.getBoundingClientRect();
    const snap = (start: number, size: number, art: number) => Math.round((start + (size - art * scale / dpr) / 2) * dpr) / dpr - start;
    skull.style.left = `${snap(box.left, box.width, skull.width)}px`;
    skull.style.top = `${snap(box.top, box.height, skull.height)}px`;
  };
  void loadCranium().then((loaded) => { if (!disposed) { cranium = loaded; drawSkull(); } });
  const resize = new ResizeObserver(() => drawSkull());
  resize.observe(board);
  /** 남은 조각을 그린다. 먹힐 조각은 비우고 점선 테두리만 남긴다. */
  const paint = () => chocolate.paint(cells().map((cell) =>
    cell.classList.contains('piece') && !cell.classList.contains('bite') ? [GAP, GAP, GAP, GAP] : null));
  const showBite = (pick: number) => { cells().forEach((cell, i) => {
    const bite = pick >= 0 && cell.classList.contains('piece') && chompBites(p, pick, i);
    cell.classList.toggle('bite', bite);
    if (!bite) return;
    const box = cell.getBoundingClientRect();
    const url = dashedFrame(box.width - 2 * GAP, box.height - 2 * GAP, window.devicePixelRatio || 1);
    cell.style.setProperty('--bite-frame', url);
  }); paint(); };
  return {
    el: view.el,
    dispose: () => { disposed = true; chocolate.dispose(); resize.disconnect(); view.dispose?.(); },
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
          drawSkull();
          labels.push('독');
        }
        cell.disabled = !opts.interactive || !has;
        cell.onpointerenter = () => { if (!cell.disabled) showBite(i); };
        cell.onpointerleave = () => showBite(-1);
        cell.setAttribute('aria-label', labels.join(' '));
      });
      paint();
    },
  };
}
