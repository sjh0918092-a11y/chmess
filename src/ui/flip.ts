// 판을 실은 두꺼운 철판이 가로 굴대를 축으로 뒤집힌다. 굴대는 양옆의 톱니에 물려 있으므로 스스로 시간을 재지 않고,
// 장면마다 기계(machine.ts)가 건네는 판 전용 회전 값만큼만 기운다. 굴대와 함께 움직이며 오버슈트 없이 멎는다.
//
// 판 그림들은 화면에 놓인 자기 크기를 재서 그리므로 진짜 판은 돌리지 않는다. 앞면과 뒷면을 베껴 돌리고, 그동안 진짜 판은 감춰 둔다.
// 면은 굴대에서 두께의 반만큼 떨어져 돌고, 그 사이를 옆면이 잇는다. 옆으로 섰을 때는 옆면만 보인다.
import { TAB_MS, type Point } from './machine/shapes';
import { h } from './dom';
import { dotGrid } from './side/grid';
import { captureBoard, prepareBoard, type BoardPlan } from './flipSnapshot';
import { flipTexture, paintFlip, type FlipTexture } from './flipRaster';
import { DISTANCE, flipAngle, outline } from './flipGeometry';
export { flipAngle, outline } from './flipGeometry';

/** 옆으로 섰을 때의 면의 밝기와, 막 보이기 시작한 옆면의 밝기 */
const DARK = .3, EDGE_DARK = .45;
/** 기계가 더 그리지 못하게 되었을 때 진짜 판을 되돌려 놓을 때까지(ms) */
const GIVE_UP = TAB_MS * 3;

/** 캔버스의 그림과 입력칸의 글까지 똑같이 베낀다 */
function copy(figure: HTMLElement): HTMLElement {
  const twin = figure.cloneNode(true) as HTMLElement;
  const from = figure.querySelectorAll<HTMLCanvasElement | HTMLInputElement>('canvas, input'), to = twin.querySelectorAll<HTMLCanvasElement | HTMLInputElement>('canvas, input');
  from.forEach((a, i) => {
    const b = to[i];
    if (a instanceof HTMLCanvasElement && b instanceof HTMLCanvasElement) { if (a.width && a.height) b.getContext('2d')!.drawImage(a, 0, 0); }
    else if (a instanceof HTMLInputElement && b instanceof HTMLInputElement) b.value = a.value;
  });
  twin.classList.remove('flipped');
  twin.classList.add('flipping');
  twin.inert = true;
  twin.setAttribute('aria-hidden', 'true');
  return twin;
}

export interface Flip {
  /** 지금 판이 side 쪽으로 넘어가고, change로 바뀐 판이 반대 면에서 나온다. change는 바로 부른다. 도는 중에 다시 부르면 그 자리에서 되돌아간다 */
  turn(change: () => void, side: 0 | 1): void;
  /** 다 뒤집힐 때까지 남은 시간(ms) */
  remaining(): number;
  /** 철판을 탭 값 tab만큼 기울이고, 그때 화면에서 가리는 다각형(CSS 픽셀)을 돌려준다. 돌고 있지 않으면 null */
  follow(tab: number): Point[] | null;
  /** 돌던 것을 치우고 진짜 판을 바로 보인다 */
  settle(): void;
  dispose(): void;
}

/** figure는 철판과 판이 든 상자, plate는 철판의 자리(CSS 픽셀)와 위아래 옆면 */
export function createFlip(figure: HTMLElement, plate: { area(): { left: number; top: number; right: number; bottom: number }; edges: HTMLElement[] }): Flip {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const raster = h('canvas', { class: 'flip-raster', 'aria-hidden': 'true' });
  const colors = getComputedStyle(document.documentElement), rgb = (name: string) => { const n = parseInt(colors.getPropertyValue(name).trim().slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const ink = rgb('--machine-dark');
  const faces: [FlipTexture | null, FlipTexture | null] = [null, null], stamps = [0, 0], waiting = new Set<HTMLElement>();
  let edges: FlipTexture[] = [], generation = 0, idle = 0, planVersion = 0, disposed = false;
  let prepared: { plan: BoardPlan; width: number; height: number; dot: number } | null = null;
  /** 돌고 있는 면과, 그것이 앞면(0)인지 뒷면(1)인지, 가는 쪽 */
  let twin: HTMLElement | null = null, face: 0 | 1 = 0, goal: 0 | 1 = 0, endsAt = 0, guard = 0;

  const cancelWarm = () => { if (idle) { if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else clearTimeout(idle); idle = 0; } };
  function warm() {
    idle = 0;
    if (disposed || twin || !figure.isConnected || reduce.matches) return;
    const area = plate.area(), { dot } = dotGrid(), width = area.right - area.left, height = area.bottom - area.top;
    if (width <= 0 || height <= 0 || prepared && prepared.width === width && prepared.height === height && prepared.dot === dot) return;
    const version = ++planVersion;
    void prepareBoard(figure, area, dot).then(plan => { if (!disposed && version === planVersion) prepared = { plan, width, height, dot }; })
      .catch((error: unknown) => console.warn('판 회전 장식을 준비하지 못했습니다.', error));
  }
  function askWarm() {
    if (disposed || idle || twin) return;
    idle = window.requestIdleCallback ? window.requestIdleCallback(warm, { timeout: 1500 }) : window.setTimeout(warm, 100);
  }
  const resize = () => { prepared = null; planVersion++; cancelWarm(); askWarm(); };
  const sizes = new ResizeObserver(askWarm); sizes.observe(figure);
  window.addEventListener('resize', resize);
  void document.fonts.ready.then(askWarm);

  function show(next: HTMLElement, side: 0 | 1) {
    twin?.remove();
    twin = next; face = side;
    figure.after(next);
    figure.classList.add('flipped');
    const box = figure.getBoundingClientRect(), { top, bottom } = plate.area();
    next.style.transformOrigin = `50% ${(top + bottom) / 2 - box.top}px`;
  }
  function prepare(node: HTMLElement, side: 0 | 1, temporary = false) {
    const version = generation, stamp = ++stamps[side], { dot } = dotGrid();
    const area = plate.area();
    if (!prepared || prepared.dot !== dot || prepared.width !== area.right - area.left || prepared.height !== area.bottom - area.top) return;
    if (temporary) { node.style.opacity = '0'; figure.after(node); waiting.add(node); }
    void captureBoard(node, area, dot, prepared.plan).then((picture) => {
      if (generation === version && stamps[side] === stamp) faces[side] = flipTexture(picture);
    }).catch((error: unknown) => console.warn('판 회전 그림을 만들지 못했습니다.', error)).finally(() => {
      if (temporary) { node.remove(); waiting.delete(node); }
    });
  }
  function settle() {
    clearTimeout(guard);
    generation++; faces.fill(null); edges = []; raster.remove();
    for (const node of waiting) node.remove(); waiting.clear();
    for (const edge of plate.edges) { edge.remove(); edge.style.transform = edge.style.filter = edge.style.visibility = ''; }
    twin?.remove(); twin = null; endsAt = 0;
    figure.classList.remove('flipped');
    askWarm();
  }

  return {
    turn(change, side) {
      cancelWarm();
      if (reduce.matches) { change(); return; }
      if (twin) { change(); prepare(copy(figure), side, true); }
      else {
        const front = copy(figure);
        change();
        show(front, side ? 0 : 1);
        prepare(front, side ? 0 : 1);
        prepare(copy(figure), side, true);
        edges = plate.edges.map((edge) => flipTexture(edge as HTMLCanvasElement));
        figure.after(...plate.edges);
        figure.after(raster);
        raster.style.display = 'none';
      }
      goal = side; endsAt = performance.now() + TAB_MS;
      clearTimeout(guard); guard = window.setTimeout(settle, GIVE_UP);
    },
    follow(tab) {
      if (!twin) return null;
      if (tab === goal) { settle(); return null; }
      const side = tab < .5 ? 0 : 1;
      if (side !== face && !faces[side]) show(copy(figure), side); // 그림이 아직 준비되지 않은 첫 장면만 기존 면을 쓴다
      const { left, top, right, bottom } = plate.area(), high = bottom - top, thick = plate.edges[0].offsetHeight, half = thick / 2, angle = flipAngle(tab), lens = `perspective(${high * DISTANCE}px) translateZ(${-half}px)`;
      const picture = faces[side];
      if (picture && edges.length === 2) {
        raster.style.display = 'block'; twin.style.opacity = '0';
        for (const edge of plate.edges) edge.style.visibility = 'hidden';
        paintFlip(raster, picture, edges[Math.sin(Math.PI * tab) >= 0 ? 1 : 0], { left, top, right, bottom }, thick, dotGrid(), tab, ink);
        return outline(angle, right - left, high, thick).map(([x, y]) => [(left + right) / 2 + x, (top + bottom) / 2 + y]);
      }
      raster.style.display = 'none'; twin.style.opacity = '';
      twin.style.transform = `${lens} rotateX(${angle}deg) translateZ(${half}px)`;
      twin.style.filter = `brightness(${DARK + (1 - DARK) * Math.cos(angle * Math.PI / 180)})`;
      // 옆면은 앞뒷면이 바뀌는 동안에도 이어서 돈다. 보는 쪽을 등진 것은 보이지 않는다
      plate.edges.forEach((edge, i) => {
        edge.style.visibility = '';
        const end = i ? 1 : -1;
        edge.style.transform = `${lens} rotateX(${180 * tab}deg) translateY(${end * high / 2}px) rotateX(${-end * 90}deg)`;
        edge.style.filter = `brightness(${EDGE_DARK + (1 - EDGE_DARK) * Math.abs(Math.sin(Math.PI * tab))})`;
      });
      return outline(angle, right - left, high, thick).map(([x, y]) => [(left + right) / 2 + x, (top + bottom) / 2 + y]);
    },
    remaining: () => Math.max(0, endsAt - performance.now()),
    settle,
    dispose() { disposed = true; planVersion++; cancelWarm(); sizes.disconnect(); window.removeEventListener('resize', resize); settle(); prepared = null; },
  };
}
