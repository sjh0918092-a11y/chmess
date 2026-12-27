// 판 옆에 놓는 쇠붙이: 단추가 박힌 쇠판과, 남은 수를 보여 주는 숫자 바퀴. 글과 버튼은 보통의 요소이고 그 자리를 재서 뒤에 그린다.
import { h } from '../dom';
import { dotGrid } from './grid';
import { createPainter, type Box, type Materials } from './paint';
import { materials, show } from './side';

export interface Keys { el: HTMLElement; repaint(): void; dispose(): void }

/** pads는 버튼이 든 쇠판들, drums는 숫자 창 하나(첫 자식)가 든 쇠판들. bolted면 drums가 양 끝을 볼트로 박은 긴 표시판이다. 버튼이 바뀌면 알아서 다시 그린다 */
export function createKeys(pads: HTMLElement[], drums: HTMLElement[], bolted = false): Keys {
  const canvas = h('canvas', { class: 'keys', width: 1, height: 1, 'aria-hidden': 'true' }), all = [...pads, ...drums];
  let m: Materials | null = null, frame = 0, drawn = '', pressed: Element | null = null, disposed = false;

  function paint() {
    frame = 0;
    if (disposed || !m || !canvas.parentElement || !canvas.getClientRects().length) return;
    const grid = dotGrid(), plates = all.map(grid.box);
    const buttons = pads.flatMap((pad) => [...pad.querySelectorAll('button')]).map((b) => ({
      box: grid.box(b), look: b.disabled ? 'off' as const : b === pressed ? 'press' as const : b.matches(':hover, :focus-visible, .key') ? 'hot' as const : 'on' as const,
    }));
    const windows = drums.map((d) => grid.box(d.firstElementChild!)), key = JSON.stringify([grid.width, grid.height, grid.device, plates, buttons, windows]);
    if (key === drawn) return;
    drawn = key;
    const area: Box = { x0: Math.min(...plates.map((b) => b.x0)) - 10, y0: Math.min(...plates.map((b) => b.y0)) - 6, x1: Math.max(...plates.map((b) => b.x1)) + 6, y1: Math.max(...plates.map((b) => b.y1)) + 10 };
    const p = createPainter(area.x1 - area.x0, area.y1 - area.y0, area.x0, area.y0, grid.screen, m);
    plates.forEach((b, i) => p.rust(b, 31 + i * 4, { face: .24, gain: 1.7 }));
    for (const { box: b, look } of buttons) p.knob((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2, look);
    for (const b of windows) p.drum(b, bolted ? 7 : 2.6);
    if (bolted) for (const b of plates.slice(pads.length)) { const y = Math.round((b.y0 + b.y1) / 2); p.screw(b.x0 + 12, y, 2); p.screw(b.x1 - 12, y, 3); }
    show(canvas, p);
    const at = canvas.offsetParent!.getBoundingClientRect();
    Object.assign(canvas.style, { width: `${p.width * grid.dot}px`, height: `${p.height * grid.dot}px`, left: `${grid.left + area.x0 * grid.dot - at.left}px`, top: `${grid.top + area.y0 * grid.dot - at.top}px` });
  }
  const repaint = () => { if (!frame && !disposed) frame = requestAnimationFrame(paint); };
  const press = (e: Event) => { pressed = e.target instanceof Element ? e.target.closest('button') : null; repaint(); };
  const release = () => { if (pressed) { pressed = null; repaint(); } };
  const sizes = new ResizeObserver(repaint), changes = new MutationObserver(repaint);
  for (const node of all) {
    sizes.observe(node);
    changes.observe(node, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'class'] });
  }
  for (const pad of pads) {
    pad.addEventListener('pointerdown', press);
    for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) pad.addEventListener(type, repaint);
  }
  window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('resize', repaint);
  void Promise.all([materials(), document.fonts.ready]).then(([ready]) => { m = ready; repaint(); });
  return {
    el: canvas, repaint,
    dispose() {
      disposed = true; cancelAnimationFrame(frame); sizes.disconnect(); changes.disconnect();
      window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); window.removeEventListener('resize', repaint);
    },
  };
}
