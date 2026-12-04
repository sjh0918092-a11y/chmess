// 격자에 돌을 놓는 계열(n목 등)의 공용 판 화면.
import type { NmokState } from '../families/nmok';
import blackUrl from '../assets/stone-black.svg';
import whiteUrl from '../assets/stone-white.svg';
import { pixelScale, pixelUnit } from '../core/pixelScale';
import { cellName } from '../families/nmok';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

export function createGridView(rows: number, cols: number, options: { raster?: boolean } = {}): BoardView & { redraw(): void } {
  const el = h('div', { class: 'board', role: 'grid', style: `--rows:${rows};--cols:${cols}` });
  const cellSize = 33;
  const canvas = options.raster === false ? null : h('canvas', {
    class: 'grid-raster', width: cols * cellSize, height: rows * cellSize, 'aria-hidden': 'true',
  });
  const raster = h('canvas', { width: cols * cellSize, height: rows * cellSize });
  const context = canvas ? raster.getContext('2d') : null;
  if (canvas) { el.classList.add('raster-board'); el.append(canvas); }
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
  // 선의 기존 고정 굵기는 유지하되, 캔버스와 같은 칸 좌표에 겹친다.
  el.append(svg);
  // 열 좌표 (a, b, c …)
  const coords = h('div', { class: 'coords', 'aria-hidden': 'true' });
  for (let c = 0; c < cols; c++) coords.append(h('span', {}, String.fromCharCode(97 + c)));
  // 행 좌표 (위에서부터 rows … 1)
  const rcoords = h('div', { class: 'rcoords', 'aria-hidden': 'true' });
  for (let r = 0; r < rows; r++) rcoords.append(h('span', {}, String(rows - r)));
  const wrap = h('div', { class: 'board-box', style: `--rows:${rows};--cols:${cols}` }, rcoords, el, h('span', {}), coords);
  // 독립된 측정 영역은 반응형 판 크기를 보존하고, 실제 판은 정수 물리 픽셀 배율로 표시한다.
  const sizer = h('div', { class: 'grid-sizer', 'aria-hidden': 'true' });
  if (canvas) wrap.append(sizer);
  const cells: HTMLButtonElement[] = [];
  let handler: ((m: unknown) => void) | undefined;
  let state: NmokState | null = null;
  let hovered = -1;
  let disposed = false;
  let pixelWidth = raster.width, pixelHeight = raster.height;
  let paddingLeft = 0, paddingTop = 0;
  const images = [new Image(), new Image()];
  const neutral = h('canvas', { width: 17, height: 17 });
  const theme = getComputedStyle(document.documentElement);
  const background = theme.getPropertyValue('--bg').trim();
  const muted = theme.getPropertyValue('--muted').trim();

  function redraw() {
    if (!context || !canvas || disposed) return;
    context.imageSmoothingEnabled = false;
    context.fillStyle = background;
    context.fillRect(0, 0, raster.width, raster.height);
    for (let i = 0; state && i < cells.length; i++) {
      const owner = state.cells[i];
      const ghost = owner < 0;
      if (ghost && (i !== hovered || cells[i].disabled || !matchMedia('(hover: hover)').matches)) continue;
      const image = images[ghost ? state.turn : owner];
      if (!image?.naturalWidth) continue;
      context.globalAlpha = ghost ? .25 : 1;
      context.drawImage(cells[i].classList.contains('preset') ? neutral : image,
        (i % cols) * cellSize + 8, Math.floor(i / cols) * cellSize + 8, 17, 17);
    }
    context.globalAlpha = 1;
    // 완성된 가상 판을 화면의 물리 픽셀 크기로 한 번만 정수 확대한다.
    const output = canvas.getContext('2d')!;
    output.imageSmoothingEnabled = false;
    output.fillStyle = background;
    output.fillRect(0, 0, canvas.width, canvas.height);
    output.drawImage(raster, paddingLeft, paddingTop, pixelWidth, pixelHeight);
  }

  function loaded() {
    if (images[0].naturalWidth) {
      const ctx = neutral.getContext('2d')!;
      ctx.clearRect(0, 0, 17, 17);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(images[0], 0, 0, 17, 17);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = muted;
      ctx.fillRect(0, 0, 17, 17);
    }
    redraw();
  }

  function resize() {
    if (!canvas || disposed) return;
    const dpr = window.devicePixelRatio || 1;
    const scale = pixelScale(raster.width, sizer.getBoundingClientRect().width, dpr);
    const physicalScale = Math.round(scale * dpr);
    pixelWidth = raster.width * physicalScale;
    pixelHeight = raster.height * physicalScale;
    const unit = pixelUnit(dpr);
    // 분수 DPR에서도 출력 캔버스의 CSS 크기와 물리 크기가 모두 정수가 되게 한다.
    const width = Math.ceil(pixelWidth / unit.physical) * unit.physical;
    const height = Math.ceil(pixelHeight / unit.physical) * unit.physical;
    paddingLeft = Math.floor((width - pixelWidth) / 2);
    paddingTop = Math.floor((height - pixelHeight) / 2);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    canvas.style.width = `${width / unit.physical * unit.css}px`;
    canvas.style.height = `${height / unit.physical * unit.css}px`;
    canvas.style.left = `${-paddingLeft / dpr}px`;
    canvas.style.top = `${-paddingTop / dpr}px`;
    Object.assign(canvas.dataset, { pixelScale: String(physicalScale), paddingLeft: String(paddingLeft), paddingTop: String(paddingTop) });
    el.style.width = `${raster.width * scale}px`;
    // 좌표 라벨을 포함한 판 전체를 같은 출력 격자에 정렬한다.
    wrap.style.left = wrap.style.top = '';
    const rect = canvas.getBoundingClientRect();
    wrap.style.left = `${Math.round(rect.left / unit.css) * unit.css - rect.left}px`;
    wrap.style.top = `${Math.round(rect.top / unit.css) * unit.css - rect.top}px`;
    redraw();
  }

  const observer = canvas ? new ResizeObserver(resize) : null;
  if (canvas) {
    images.forEach((image) => image.addEventListener('load', loaded));
    images[0].src = blackUrl;
    images[1].src = whiteUrl;
    observer!.observe(sizer);
    observer!.observe(wrap);
    window.addEventListener('resize', resize);
  }
  for (let i = 0; i < rows * cols; i++) {
    const b = h('button', { class: 'cell', type: 'button', role: 'gridcell' });
    b.addEventListener('click', () => { if (!b.disabled && handler) handler(i); });
    b.addEventListener('pointerenter', () => { hovered = i; redraw(); });
    b.addEventListener('pointerleave', () => { hovered = -1; redraw(); });
    cells.push(b);
    el.append(b);
  }

  return {
    el: wrap,
    redraw,
    dispose() {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      images.forEach((image) => image.removeEventListener('load', loaded));
    },
    update(raw, opts: ViewOptions) {
      const s = raw as NmokState;
      state = s;
      handler = opts.onMove;
      const fx = opts.effect;
      const placed = new Set(fx?.placed ?? []);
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
          b.append(h('span', { class: `stone ${v === 0 ? 'black' : 'white'}` }));
          b.setAttribute('aria-label', `${name} ${v === 0 ? '선공' : '후공'}`);
        } else {
          b.append(h('span', { class: `stone ghost ${s.turn === 0 ? 'black' : 'white'}` }));
          b.setAttribute('aria-label', `${name} 빈칸`);
        }
      });
      redraw();
    },
  };
}
