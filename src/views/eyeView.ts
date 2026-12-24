// 개안(따로따로) 화면: 빈칸을 누르면 금이 벌어지며 그 자리에서 눈을 뜬다. ×는 뜬 눈과 맞닿아 눈을 뜨게 할 수 없는 칸이다.
// 두 사람이 뜨게 하는 눈은 같다. 누가 떴는지는 수순에서만 알 수 있다.
import eyeUrl from '../assets/winged-heart/eye.png';
import { spacing, type SpacingParams, type SpacingState } from '../families/spacing';
import { h } from '../ui/dom';
import { crackColumn, EYE_FRONT, EYE_PEEK, EYE_SIZE, gazeFrame, openingFrame, TURN_END, TURN_START } from '../ui/eyeFrames';
import { recolorSheet } from '../ui/recolorSheet';
import type { BoardView, ViewOptions } from './types';

/** 칸 하나의 그림 픽셀. 32픽셀 눈 둘레에 2픽셀씩 비운다. */
const CELL = 36, INSET = (CELL - EYE_SIZE) / 2;
/** × 한 변의 그림 픽셀 */
const CROSS = 10;
/** 왼쪽·아래 좌표 글자 자리(CSS 픽셀) */
const PAD = 26;

/** 시트의 감은 눈과 뜨는 장면(0~3)을 금이 벌어지는 장면으로 바꾼다. 틈으로는 정면 눈이 보인다. */
function drawCracks(sheet: HTMLCanvasElement) {
  const ctx = sheet.getContext('2d')!;
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
  ctx.clearRect(0, 0, EYE_FRONT * EYE_SIZE, EYE_SIZE);
  for (let n = 0; n < EYE_FRONT; n++) for (let x = 0; x < EYE_SIZE; x++) {
    const gap = crackColumn(n, x);
    if (!gap) continue;
    const left = n * EYE_SIZE + x, height = gap.bottom - gap.top + 1;
    ctx.fillRect(left, gap.top, 1, height);
    if (height > 2) ctx.drawImage(sheet, EYE_FRONT * EYE_SIZE + x, gap.top + 1, 1, height - 2, left, gap.top + 1, 1, height - 2);
  }
}

export function createEyeView({ rows, cols }: SpacingParams): BoardView {
  const W = cols * CELL, H = rows * CELL;
  const canvas = h('canvas', { class: 'eye-canvas', 'aria-hidden': 'true' });
  const cells = Array.from({ length: rows * cols }, (_, i) => h('button', {
    class: 'cell', type: 'button', role: 'gridcell',
    onclick: () => { if (!cells[i].disabled) options.onMove?.(i); },
    onpointerenter: (e: Event) => { if ((e as PointerEvent).pointerType !== 'touch') { hover = i; render(); } },
    onpointerleave: () => { hover = -1; render(); },
    onfocus: () => { focused = cells[i].matches(':focus-visible') ? i : -1; render(); },
    onblur: () => { focused = -1; render(); },
  }) as HTMLButtonElement);
  const board = h('div', { class: 'eye-board', role: 'grid', 'aria-label': `가로 ${cols}칸, 세로 ${rows}칸 판`, style: `--rows:${rows};--cols:${cols}` },
    canvas, ...cells);
  const letters = h('div', { class: 'eye-cols', 'aria-hidden': 'true', style: `--cols:${cols}` },
    ...Array.from({ length: cols }, (_, c) => h('span', {}, String.fromCharCode(97 + c))));
  const numbers = h('div', { class: 'eye-rows', 'aria-hidden': 'true', style: `--rows:${rows}` },
    ...Array.from({ length: rows }, (_, r) => h('span', {}, String(rows - r))));
  const sizer = h('div', { class: 'eye-sizer', 'aria-hidden': 'true' });
  const el = h('div', { class: 'eye-view', style: `--eye-pad:${PAD}px` }, sizer,
    h('div', { class: 'eye-frame' }, numbers, board, letters));
  const context = canvas.getContext('2d')!;
  const theme = getComputedStyle(document.documentElement);
  const rule = theme.getPropertyValue('--rule').trim(), faint = theme.getPropertyValue('--faint').trim();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let sheet: HTMLCanvasElement | null = null;
  let state: SpacingState | null = null;
  let options: ViewOptions = { interactive: false };
  let legal = new Set<number>();
  /** 마지막에 뜬 눈과 그 직전에 뜬 눈. 다른 눈은 마지막 눈을 본다. */
  let last = -1, previous = -1;
  let hover = -1, focused = -1, opening = -1;
  let frame = 0, scale = 1, disposed = false;

  const look = (i: number, target: number) => target < 0 ? EYE_FRONT
    : gazeFrame(target % cols - i % cols, Math.floor(target / cols) - Math.floor(i / cols));

  function eyeAt(i: number, elapsed: number): number | null {
    if (state!.cells[i] === -1) {
      return !cells[i].disabled && (i === hover || i === focused) ? EYE_PEEK : null;
    }
    if (i === last) return openingFrame(elapsed);
    if (elapsed < TURN_START) return look(i, previous);
    return elapsed < TURN_END ? EYE_FRONT : look(i, last);
  }

  function drawCross(i: number) {
    const x = (i % cols) * CELL + (CELL - CROSS) / 2, y = Math.floor(i / cols) * CELL + (CELL - CROSS) / 2;
    context.fillStyle = faint;
    for (let k = 0; k < CROSS; k++) {
      context.fillRect(x + k, y + k, 1, 1);
      context.fillRect(x + CROSS - 1 - k, y + k, 1, 1);
    }
  }

  function render() {
    cancelAnimationFrame(frame); frame = 0;
    if (disposed || !sheet || !state) return;
    const elapsed = opening < 0 ? Infinity : performance.now() - opening;
    context.imageSmoothingEnabled = false;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, W, H);
    context.fillStyle = rule;
    for (let c = 1; c < cols; c++) context.fillRect(c * CELL, 0, 1, H);
    for (let r = 1; r < rows; r++) context.fillRect(0, r * CELL, W, 1);
    for (let i = 0; i < cells.length; i++) {
      if (state.cells[i] === -1 && !legal.has(i)) { drawCross(i); continue; }
      const n = eyeAt(i, elapsed);
      if (n === null) continue;
      context.drawImage(sheet, n * EYE_SIZE, 0, EYE_SIZE, EYE_SIZE,
        (i % cols) * CELL + INSET, Math.floor(i / cols) * CELL + INSET, EYE_SIZE, EYE_SIZE);
    }
    if (elapsed < TURN_END) frame = requestAnimationFrame(render);
    else opening = -1;
  }

  /** 그림 한 픽셀이 물리 픽셀에 정확히 놓이게 한다. 1배도 넘치는 좁은 창에서만 줄인다. */
  function resize() {
    if (disposed) return;
    const dpr = window.devicePixelRatio || 1;
    // 눈이 가운데에 오도록 좌표 글자 자리를 양옆에 똑같이 비운다.
    const fit = Math.min((sizer.clientWidth - 2 * PAD) / W, (sizer.clientHeight - PAD) / H) * dpr;
    if (!(fit > 0)) return;
    const shown = fit < 1 ? fit : Math.floor(fit);
    scale = Math.max(1, shown);
    canvas.width = W * scale; canvas.height = H * scale;
    board.style.width = `${W * shown / dpr}px`; board.style.height = `${H * shown / dpr}px`;
    align();
    render();
  }
  function align() {
    if (disposed) return;
    board.style.left = board.style.top = '0px';
    const dpr = window.devicePixelRatio || 1, rect = board.getBoundingClientRect();
    const x = rect.left + window.scrollX, y = rect.top + window.scrollY;
    board.style.left = `${Math.round(x * dpr) / dpr - x}px`;
    board.style.top = `${Math.round(y * dpr) / dpr - y}px`;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(sizer);
  window.addEventListener('resize', resize);
  window.addEventListener('scroll', align, true);
  void recolorSheet(eyeUrl, '--light').then(loaded => {
    if (disposed) return;
    drawCracks(loaded);
    sheet = loaded; el.dataset.loaded = 'true'; resize();
  }).catch(() => {
    if (!disposed) el.append(h('p', { role: 'alert' }, '눈을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'));
  });

  return {
    el,
    update(raw, opts) {
      const next = raw as SpacingState;
      const placed = opts.effect?.placed?.[0] ?? -1;
      // 봇이 생각 중으로 바뀌는 같은 국면 갱신은 진행 중인 연출을 끊지 않는다.
      if (!state || next.occupied !== state.occupied || placed !== last) {
        previous = last;
        last = placed;
        opening = opts.animate && placed >= 0 && !reducedMotion.matches ? performance.now() : -1;
      }
      state = next;
      options = opts;
      legal = new Set(spacing.moves(next));
      board.classList.toggle('interactive', opts.interactive);
      const key = new Set((opts.highlight ?? []) as number[]);
      cells.forEach((cell, i) => {
        const open = next.cells[i] !== -1;
        cell.disabled = !opts.interactive || !legal.has(i);
        cell.classList.toggle('key', key.has(i));
        cell.setAttribute('aria-label', `${spacing.label(next, i)} ${open ? '뜬 눈' : legal.has(i) ? '빈칸' : '눈을 뜨게 할 수 없음'}`);
      });
      render();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', align, true);
    },
  };
}
