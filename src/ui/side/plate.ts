// 판이 올라앉은 철판. 가로 굴대에 꿰여 있어, 연구와 연습 대국을 오갈 때 판을 실은 채 뒤집힌다(ui/flip.ts).
// 판 그림이 따로 없는 게임에는 철판에 밝은 칠을 해 둔다. 가장자리는 칠이 닳아 쇠가 드러난다.
import { h } from '../dom';
import { threshold } from '../photoBoard';
import { dotGrid } from './grid';
import { createPainter, LIT, STEEL, type Box, type Materials } from './paint';
import { materials, show } from './side';

/** 철판이 판 밖으로 나오는 폭(점). 위아래는 탭의 틀과 차례 표시판에서 떨어져 보일 만큼만 나온다 */
const RIM = { x: 12, top: 5, bottom: 7 } as const;
/** 굴대의 굵기와, 철판 양옆으로 나온 길이(점) */
const AXLE = { half: 5, out: 9 } as const;
/** 철판의 두께(점). 뒤집힐 때 옆면으로 보인다 */
const THICK = 17;
/** 그림자까지 담을 여백(점) */
const PAD = 12;
/** 칠이 닳은 가장자리의 폭(점) */
const WORN = 7;

export interface Plate {
  /** 철판과 그 뒤의 굴대 */
  el: HTMLElement; axle: HTMLElement;
  /** 두꺼운 옆면. 위와 아래에 하나씩이고, 뒤집히는 동안에만 화면에 놓는다 */
  edges: [HTMLElement, HTMLElement];
  /** 철판의 자리(CSS 픽셀) */
  area(): { left: number; top: number; right: number; bottom: number };
  dispose(): void;
}

/** sheet는 판이 놓이는 자리. painted면 그 자리에 밝은 칠을 한다 */
export function createPlate(sheet: HTMLElement, painted: boolean): Plate {
  const canvas = h('canvas', { class: 'board-plate', width: 1, height: 1, 'aria-hidden': 'true' });
  const axle = h('canvas', { class: 'board-plate axle', width: 1, height: 1, 'aria-hidden': 'true' });
  const edges = [0, 1].map(() => h('canvas', { class: 'plate-edge', width: 1, height: 1, 'aria-hidden': 'true' })) as [HTMLCanvasElement, HTMLCanvasElement];
  let m: Materials | null = null, frame = 0, drawn = '', disposed = false;

  function paint() {
    frame = 0;
    if (disposed || !m || !sheet.getClientRects().length) return;
    const grid = dotGrid(), s = grid.box(sheet), key = JSON.stringify([s, grid.width, grid.height, grid.device]);
    if (key === drawn || s.x1 <= s.x0) return;
    drawn = key;
    const b: Box = { x0: s.x0 - RIM.x, y0: s.y0 - RIM.top, x1: s.x1 + RIM.x, y1: s.y1 + RIM.bottom }, middle = Math.round((b.y0 + b.y1) / 2);
    const figure = canvas.offsetParent as HTMLElement, inside = figure.getBoundingClientRect(), outside = figure.offsetParent!.getBoundingClientRect(); // 옆면은 상자 밖, 베낀 판 곁에 놓인다
    const lay = (target: HTMLCanvasElement, area: Box, draw: (p: ReturnType<typeof createPainter>) => void, pad = PAD, at = inside) => {
      const x0 = area.x0 - pad, y0 = area.y0 - pad, p = createPainter(area.x1 - area.x0 + pad * 2, area.y1 - area.y0 + pad * 2, x0, y0, grid.screen, m!);
      draw(p); show(target, p);
      Object.assign(target.style, { width: `${p.width * grid.dot}px`, height: `${p.height * grid.dot}px`, left: `${grid.left + x0 * grid.dot - at.left}px`, top: `${grid.top + y0 * grid.dot - at.top}px` });
    };
    lay(canvas, b, (p) => {
      p.tread(b, 2);
      if (!painted) return;
      for (let y = s.y0; y < s.y1; y++) for (let x = s.x0; x < s.x1; x++) {
        const edge = Math.min(x - s.x0, s.x1 - 1 - x, y - s.y0, s.y1 - 1 - y);
        const chip = 1.6 * Math.sin(x * .31 + y * .17) + 1.3 * Math.sin(x * .13 - y * .37) + Math.sin(x * .71 + y * .59);
        if (edge >= WORN + 4 || (edge + chip) / WORN > threshold(x, y)) p.set(x, y, LIT);
      }
    });
    const rod: Box = { x0: b.x0 - AXLE.out, y0: middle - AXLE.half, x1: b.x1 + AXLE.out, y1: middle + AXLE.half };
    lay(axle, rod, (p) => p.beam(rod));
    // 옆면은 굴대 높이에 그려 두고, 위아래 끝으로는 뒤집을 때 옮긴다. 양쪽 모서리가 빛나는 잘린 쇠다
    const side: Box = { x0: b.x0, y0: middle - (THICK >> 1), x1: b.x1, y1: middle - (THICK >> 1) + THICK };
    edges.forEach((edge, i) => lay(edge, side, (p) => {
      p.rust(side, 41 + i * 4, { face: .46, gain: 1.9, depth: 0, edge: .8 });
      for (let x = side.x0; x < side.x1; x++) { p.set(x, side.y0, STEEL, .95); p.set(x, side.y1 - 1, STEEL, .95); }
    }, 0, outside));
  }
  const repaint = () => { if (!frame && !disposed) frame = requestAnimationFrame(paint); };
  const sizes = new ResizeObserver(repaint);
  sizes.observe(sheet);
  window.addEventListener('resize', repaint);
  void materials().then((ready) => { m = ready; repaint(); });

  return {
    el: canvas, axle, edges,
    area() {
      const { dot } = dotGrid(), r = sheet.getBoundingClientRect();
      return { left: r.left - RIM.x * dot, top: r.top - RIM.top * dot, right: r.right + RIM.x * dot, bottom: r.bottom + RIM.bottom * dot };
    },
    dispose() { disposed = true; cancelAnimationFrame(frame); sizes.disconnect(); window.removeEventListener('resize', repaint); },
  };
}
