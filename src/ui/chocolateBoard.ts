// 초콜릿 두 게임의 판 그림. 칸 버튼 뒤에 캔버스 한 장을 깔고 물리 픽셀 크기에서 칸을 찍는다.
import { chocolateEdges, stampChocolate } from './chocolateTile';
import { h } from './dom';

/** 칸의 위·오른쪽·아래·왼쪽을 바탕색으로 비우는 폭(CSS px). null이면 칸을 그리지 않는다. */
export type ChocolateGap = readonly [number, number, number, number] | null;

export function createChocolateBoard(board: HTMLElement, rows: number, cols: number) {
  const canvas = h('canvas', { class: 'chocolate', width: 1, height: 1, 'aria-hidden': 'true' });
  board.prepend(canvas);
  const theme = getComputedStyle(document.documentElement);
  const rgb = (name: string): [number, number, number] => {
    const n = parseInt(theme.getPropertyValue(name).trim().slice(1), 16);
    return [n >> 16, n >> 8 & 255, n & 255];
  };
  const colors = { bg: rgb('--bg'), rule: rgb('--rule'), ink: rgb('--ink') };
  // 도전 화면의 막(darkWorld)이 바탕색과 먹색을 맞바꾸므로 미리 바꿔 찍는다. 그래야 빛이 그대로 왼쪽 위에서 온다.
  const darkColors = { ...colors, bg: colors.ink, ink: colors.bg };
  const page = document.documentElement;
  let gaps: ChocolateGap[] = [];

  function align() {
    const dpr = window.devicePixelRatio || 1, box = board.getBoundingClientRect();
    canvas.style.left = `${Math.round(box.left * dpr) / dpr - box.left}px`;
    canvas.style.top = `${Math.round(box.top * dpr) / dpr - box.top}px`;
  }
  function draw() {
    const dpr = window.devicePixelRatio || 1, box = board.getBoundingClientRect();
    const width = Math.round(box.width * dpr), height = Math.round(box.height * dpr);
    if (!width || !height || !gaps.length) return;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    canvas.style.width = `${width / dpr}px`; canvas.style.height = `${height / dpr}px`;
    align();
    const context = canvas.getContext('2d')!;
    const pixels = context.createImageData(width, height);
    const edges = chocolateEdges(width / cols);
    const palette = page.classList.contains('dark-world') ? darkColors : colors;
    gaps.forEach((gap, i) => {
      if (!gap) return;
      const [t, r, b, l] = gap.map((n) => Math.round(n * dpr));
      const x = i % cols, y = Math.floor(i / cols);
      const x0 = Math.round(x * width / cols) + l, x1 = Math.round((x + 1) * width / cols) - r;
      const y0 = Math.round(y * height / rows) + t, y1 = Math.round((y + 1) * height / rows) - b;
      stampChocolate(pixels.data, width, x0, y0, x1 - x0, y1 - y0, edges, palette);
    });
    context.putImageData(pixels, 0, 0);
  }

  const observer = new ResizeObserver(draw);
  observer.observe(board);
  const darkness = new MutationObserver(draw);
  darkness.observe(page, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', draw);
  window.addEventListener('scroll', align, true);
  return {
    /** 칸 번호 순서의 틈 목록으로 다시 그린다. */
    paint(next: ChocolateGap[]) { gaps = next; draw(); },
    dispose() {
      observer.disconnect();
      darkness.disconnect();
      window.removeEventListener('resize', draw);
      window.removeEventListener('scroll', align, true);
    },
  };
}
