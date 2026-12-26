// 수정·착상: 체스판 사진 위에서 정자를 옮겨 난자에 넣는다. 규칙은 keyhole 계열이다.
import { keyhole, keyholeVisited, type KeyholeState } from '../families/keyhole';
import board4 from '../assets/fertilization/board-4.webp';
import board5 from '../assets/fertilization/board-5.webp';
import spermUrl from '../assets/fertilization/sperm.webp';
import egg0 from '../assets/fertilization/egg-0.webp';
import egg1 from '../assets/fertilization/egg-1.webp';
import egg2 from '../assets/fertilization/egg-2.webp';
import egg3 from '../assets/fertilization/egg-3.webp';
import egg4 from '../assets/fertilization/egg-4.webp';
import egg5 from '../assets/fertilization/egg-5.webp';
import egg6 from '../assets/fertilization/egg-6.webp';
import egg7 from '../assets/fertilization/egg-7.webp';
import egg8 from '../assets/fertilization/egg-8.webp';
import { h } from '../ui/dom';
import { loadImage, readGray, type Gray } from '../ui/grayImage';
import { EMPTY, INK, LIGHT, ditherBoard, edge, stampCross, stampDot, stampPiece, type Dots } from '../ui/photoBoard';
import type { BoardView, ViewOptions } from './types';

const BOARDS: Record<number, string> = { 4: board4, 5: board5 };
const EGGS = [egg0, egg1, egg2, egg3, egg4, egg5, egg6, egg7, egg8];
/** 정자가 들어간 뒤 난자 그림이 바뀌는 시각(ms). 한참 가만히 있다가 둘로, 끝난 듯 멈췄다가 넷으로 갈라진다. */
export const DIVISION = [900, 1160, 1360, 1530, 2150, 2390, 2590, 2760] as const;
/** 판 한 변의 점 수. 화면 배율이 높으면 점 하나가 물리 픽셀 여러 개가 된다(가장 작아도 2) */
const DOTS = 360;
/** 물체 크기(칸 폭에 대한 비율) */
const SPERM_SIZE = 1, EGG_SIZE = 1.04;

export function createFertilizationView(size: number): BoardView {
  const goal = size - 1;
  const canvas = h('canvas', { class: 'photo-board', width: 1, height: 1, 'aria-hidden': 'true' });
  const board = h('div', { class: 'photo-cells', role: 'grid' });
  const label = (text: string, x: number, y: number) =>
    h('span', { class: 'photo-coord', 'aria-hidden': 'true', style: `left:${x * 100}%;top:${y * 100}%` }, text);
  const middle = (n: number) => edge(n + .5, size), inRim = edge(-.36, size);
  const coords = Array.from({ length: size }, (_, i) => [
    label(String.fromCharCode(97 + i), middle(i), 1 - inRim), label(String(size - i), inRim, middle(i)),
  ]).flat();
  const el = h('div', { class: 'fertilization-view' }, canvas, board, ...coords);
  const inset = `${edge(0, size) * 100}%`;
  board.style.cssText = `inset:${inset};grid-template:repeat(${size}, 1fr) / repeat(${size}, 1fr)`;

  const page = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let handler: ((m: unknown) => void) | undefined;
  let state: KeyholeState | null = null;
  let interactive = false;
  let stage = 0; // 지금 난자 그림 번호
  let dividing = false;
  let timers: number[] = [];
  let images: { board: HTMLImageElement; sperm: HTMLImageElement; eggs: HTMLImageElement[] } | null = null;
  let drawn: { board: Dots; sperm: Gray; eggs: Gray[]; cell: number } | null = null;
  let disposed = false;

  const cells = Array.from({ length: size * size }, (_, i) => {
    const cell = h('button', { class: 'cell', type: 'button', role: 'gridcell', onclick: () => handler?.(i) });
    board.append(cell);
    return cell;
  });

  function draw() {
    if (!drawn || !state || disposed) return;
    const { cell } = drawn, frame: Dots = { ...drawn.board, dots: drawn.board.dots.slice() };
    const x = (i: number, at = .5) => edge(i % size + at, size) * frame.width;
    const y = (i: number, at = .5) => edge(Math.floor(i / size) + at, size) * frame.height;
    const finished = state.at === goal;
    for (let i = 0; i < cells.length; i++) if (i !== state.at && keyholeVisited(state, i)) stampCross(frame, x(i), y(i), Math.max(3, Math.round(cell * .11)));
    stampPiece(frame, drawn.eggs[finished ? stage : 0], x(goal), y(goal));
    if (!finished) {
      stampPiece(frame, drawn.sperm, x(state.at), y(state.at));
      // 난자는 칸을 거의 채우므로, 빛을 받는 쪽에 검은 점을 핵처럼 찍는다
      for (const i of keyhole.moves(state)) i === goal ? stampDot(frame, x(i, .61), y(i, .46), INK) : stampDot(frame, x(i), y(i), LIGHT);
    }
    const theme = getComputedStyle(page);
    const rgb = (name: string) => { const n = parseInt(theme.getPropertyValue(name).trim().slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
    // 도전 화면의 막(darkWorld)이 바탕색과 먹색을 맞바꾸므로 미리 바꿔 칠한다. 그래야 빛과 칸 색이 그대로다.
    const dark = page.classList.contains('dark-world'), bg = rgb('--bg'), ink = rgb('--ink'), light = rgb('--light');
    const empty = dark ? ink : bg, inked = dark ? bg : ink;
    const context = canvas.getContext('2d')!, pixels = context.createImageData(frame.width, frame.height);
    frame.dots.forEach((kind, i) => pixels.data.set([...(kind === EMPTY ? empty : kind === INK ? inked : light), 255], i * 4));
    context.putImageData(pixels, 0, 0);
  }

  /** 점이 물리 픽셀에 딱 맞게 캔버스 크기와 자리를 정하고, 그 크기에서 그림을 다시 읽는다. */
  function layout() {
    const width = el.getBoundingClientRect().width;
    if (!images || !width || disposed) return;
    const dpr = window.devicePixelRatio || 1, dot = Math.max(2, Math.round(width * dpr / DOTS)) / dpr;
    const n = Math.floor(width / dot), cell = n * (edge(1, size) - edge(0, size));
    canvas.style.width = canvas.style.height = `${n * dot}px`;
    if (canvas.width !== n || !drawn) {
      canvas.width = canvas.height = n;
      const read = (image: HTMLImageElement, ratio: number) => { const s = Math.round(cell * ratio); return readGray(image, s, s); };
      drawn = { board: ditherBoard(readGray(images.board, n, n)), sperm: read(images.sperm, SPERM_SIZE), eggs: images.eggs.map((e) => read(e, EGG_SIZE)), cell };
    }
    align();
    draw();
  }
  function align() {
    const dpr = window.devicePixelRatio || 1, box = el.getBoundingClientRect();
    canvas.style.left = `${Math.round(box.left * dpr) / dpr - box.left}px`;
    canvas.style.top = `${Math.round(box.top * dpr) / dpr - box.top}px`;
  }

  function stopDividing() { timers.forEach(clearTimeout); timers = []; dividing = false; }
  function divide() {
    stopDividing();
    dividing = true; stage = 0;
    timers = DIVISION.map((at, i) => window.setTimeout(() => {
      stage = i + 1;
      if (stage === DIVISION.length) dividing = false;
      draw();
    }, at));
  }

  const observer = new ResizeObserver(layout);
  observer.observe(el);
  const darkness = new MutationObserver(draw);
  darkness.observe(page, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', layout);
  window.addEventListener('scroll', align, true);
  void Promise.all([loadImage(BOARDS[size]), loadImage(spermUrl), ...EGGS.map(loadImage)]).then(([photo, sperm, ...eggs]) => {
    images = { board: photo, sperm, eggs };
    layout();
  }).catch(() => { /* 그림이 없어도 칸은 누를 수 있다 */ });

  return {
    el,
    endingTime: () => reduce.matches ? 0 : DIVISION[DIVISION.length - 1],
    dispose() {
      disposed = true;
      stopDividing();
      observer.disconnect();
      darkness.disconnect();
      window.removeEventListener('resize', layout);
      window.removeEventListener('scroll', align, true);
    },
    update(raw, opts: ViewOptions) {
      state = raw as KeyholeState;
      handler = opts.onMove;
      interactive = opts.interactive;
      const finished = state.at === goal;
      if (!finished) { stopDividing(); stage = 0; }
      else if (opts.animate && !reduce.matches) divide();
      // 갈라지는 도중에 같은 국면을 다시 그리면(대국이 끝나며 버튼이 바뀔 때) 그대로 잇는다
      else if (!dividing) stage = EGGS.length - 1;
      board.dataset.position = String(state.at);
      const legal = new Set(keyhole.moves(state));
      cells.forEach((cell, i) => {
        cell.disabled = !interactive || !legal.has(i);
        const words = [keyhole.label(state!, i)];
        if (i === goal) words.push('난자');
        if (i === state!.at) words.push('정자');
        else if (keyholeVisited(state!, i)) words.push('지나온 칸');
        if (legal.has(i)) words.push('이동 가능');
        cell.setAttribute('aria-label', words.join(' '));
      });
      draw();
    },
  };
}
