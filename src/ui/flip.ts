// 판을 실은 두꺼운 철판이 가로 굴대를 축으로 뒤집힌다. 굴대는 양옆의 톱니에 물려 있으므로 스스로 시간을 재지 않고,
// 장면마다 기계(machine.ts)가 건네는 탭 값만큼만 기운다. 그래서 톱니와 늘 함께 움직이고 함께 멎는다.
//
// 판 그림들은 화면에 놓인 자기 크기를 재서 그리므로 진짜 판은 돌리지 않는다. 앞면과 뒷면을 베껴 돌리고, 그동안 진짜 판은 감춰 둔다.
// 면은 굴대에서 두께의 반만큼 떨어져 돌고, 그 사이를 옆면이 잇는다. 옆으로 섰을 때는 옆면만 보인다.
import { TAB_MS, type Point } from './machine/shapes';
import { h } from './dom';
import { dotGrid } from './side/grid';
import { captureBoard, prepareBoard, type BoardPlan } from './flipSnapshot';
import { createFlipRaster, type Bulge, type FlipFace } from './flipRaster';
import { DISTANCE, flipAngle, outline } from './flipGeometry';
export { flipAngle, outline } from './flipGeometry';

/** 옆으로 섰을 때의 면의 밝기와, 막 보이기 시작한 옆면의 밝기 */
const DARK = .3, EDGE_DARK = .45;
/** 간직해 둘 장식의 수 */
const PLANS = 3;
/** 뒷면을 베끼기 전에 기다리는 시간(ms). 바뀐 판의 단추와 그림이 다시 그려진 뒤라야 멎었을 때 달라지지 않는다 */
const BACK_WAIT = 150;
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

/** figure는 철판과 판이 든 상자, plate는 철판의 자리(CSS 픽셀)와 위아래 옆면.
 *  onTurn은 기계가 실제로 움직이는 첫 장면에 한 번 부른다. */
export function createFlip(figure: HTMLElement, plate: { area(): { left: number; top: number; right: number; bottom: number }; edges: HTMLElement[] }, onTurn?: () => void): Flip {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const raster = h('canvas', { class: 'flip-raster', 'aria-hidden': 'true' });
  const colors = getComputedStyle(document.documentElement), rgb = (name: string) => { const n = parseInt(colors.getPropertyValue(name).trim().slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const painter = createFlipRaster(raster, rgb('--machine-dark'));
  /** 면에서 튀어나온 원통. 상점에만 있다 */
  const bulges: [Bulge | null, Bulge | null] = [null, null];
  const faces: [FlipFace | null, FlipFace | null] = [null, null], stamps = [0, 0], waiting = new Set<HTMLElement>();
  let edges: FlipFace[] = [], generation = 0, idle = 0, planVersion = 0, disposed = false;
  /** 물리 픽셀 하나의 크기(CSS 픽셀). 화면에 보이는 그대로 베낀다 */
  const pixelSize = () => 1 / (window.devicePixelRatio || 1);
  /** 철판의 자리를 물리 픽셀에 맞춘 것. 어긋나면 정면에서도 무늬가 반 픽셀씩 뭉개진다 */
  const place = () => { const area = plate.area(), snap = (v: number) => Math.round(v / pixelSize()) * pixelSize(); return { left: snap(area.left), top: snap(area.top), right: snap(area.right), bottom: snap(area.bottom) }; };
  /** 미리 그려 둔 장식. 단추가 켜지고 꺼진 모양이 앞뒷면에서 다르므로 모양마다 따로 둔다. 판의 칸은 꺼져도 그대로 보인다 */
  let prepared: { plan: BoardPlan; key: string }[] = [];
  const keyOf = (node: HTMLElement) => {
    const { left, top, right, bottom } = place(), buttons = [...node.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')];
    const shop = node.classList.contains('shopping') ? node.querySelector('.shop-board')?.textContent : ''; // 상점은 같은 단추라도 물건에 따라 줄과 폭이 다르다
    return [right - left, bottom - top, pixelSize(), shop, ...buttons.map((n) => n.className + (n.disabled && !n.matches('.cell') ? '-' : ''))].join();
  };
  const remember = (key: string, plan: BoardPlan) => { prepared = [{ key, plan }, ...prepared.filter((p) => p.key !== key)].slice(0, PLANS); };
  /** 돌고 있는 면과, 그것이 앞면(0)인지 뒷면(1)인지, 가는 쪽 */
  let twin: HTMLElement | null = null, face: 0 | 1 = 0, goal: 0 | 1 = 0, endsAt = 0, guard = 0, later = 0;
  let turnSound = false;

  const cancelWarm = () => { if (idle) { if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else clearTimeout(idle); idle = 0; } };
  function warm() {
    idle = 0;
    if (disposed || twin || !painter || !figure.isConnected || reduce.matches) return;
    const area = place(), key = keyOf(figure);
    if (area.right <= area.left || area.bottom <= area.top || prepared[0]?.key === key) return;
    const version = ++planVersion, ready = prepared.find((p) => p.key === key);
    if (ready) { remember(key, ready.plan); return; }
    void prepareBoard(figure, area, pixelSize()).then(plan => { if (!disposed && version === planVersion) remember(key, plan); })
      .catch((error: unknown) => console.warn('판 회전 장식을 준비하지 못했습니다.', error));
  }
  function askWarm() {
    if (disposed || idle || twin) return;
    idle = window.requestIdleCallback ? window.requestIdleCallback(warm, { timeout: 1500 }) : window.setTimeout(warm, 100);
  }
  const resize = () => { prepared = []; planVersion++; cancelWarm(); askWarm(); };
  const sizes = new ResizeObserver(askWarm); sizes.observe(figure);
  window.addEventListener('resize', resize);
  void document.fonts.ready.then(askWarm);

  function show(next: HTMLElement, side: 0 | 1) {
    twin?.remove();
    twin = next; face = side;
    figure.after(next);
    figure.classList.add('flipped');
    const box = figure.getBoundingClientRect(), { top, bottom } = place();
    next.style.transformOrigin = `50% ${(top + bottom) / 2 - box.top}px`;
  }
  /** 면을 베껴 올린다. 화면에 도는 면은 기울면 자리를 잴 수 없으므로, 장식부터 그려야 할 때는 한 벌 더 베껴 둔다 */
  async function prepare(source: HTMLElement, side: 0 | 1) {
    if (!painter) return;
    const version = generation, stamp = ++stamps[side], area = place(), pixel = pixelSize(), key = keyOf(source), stale = () => generation !== version || stamps[side] !== stamp;
    let plan = prepared.find((p) => p.key === key)?.plan;
    const node = source !== twin ? source : plan ? null : copy(source);
    if (node) { node.style.opacity = '0'; figure.after(node); waiting.add(node); }
    try {
      if (!plan) {
        plan = await prepareBoard(node ?? source, area, pixel);
        if (stale()) return;
        remember(key, plan);
      }
      const picture = await captureBoard(node ?? source, area, pixel, plan);
      if (stale()) return;
      if (faces[side]) painter.drop(faces[side]!);
      faces[side] = painter.load(picture);
      const barrel = source.classList.contains('shopping') ? (node ?? source).querySelector('.shop-barrel')?.getBoundingClientRect() : null, wide = area.right - area.left, high = area.bottom - area.top;
      bulges[side] = barrel ? { x0: (barrel.left - area.left) / wide, x1: (barrel.right - area.left) / wide, y0: (barrel.top - area.top) / high, y1: (barrel.bottom - area.top) / high } : null;
    } catch (error) { console.warn('판 회전 그림을 만들지 못했습니다.', error); }
    finally { if (node) { node.remove(); waiting.delete(node); } }
  }
  function settle() {
    clearTimeout(guard); clearTimeout(later);
    for (const picture of [...faces, ...edges]) if (picture) painter?.drop(picture);
    generation++; faces.fill(null); bulges.fill(null); edges = []; raster.remove();
    for (const node of waiting) node.remove(); waiting.clear();
    for (const edge of plate.edges) { edge.remove(); edge.style.transform = edge.style.filter = edge.style.visibility = ''; }
    twin?.remove(); twin = null; endsAt = 0; turnSound = false;
    figure.classList.remove('flipped');
    askWarm();
  }

  return {
    turn(change, side) {
      cancelWarm();
      if (reduce.matches) { change(); return; }
      if (twin) change();
      else {
        const front = copy(figure);
        change();
        show(front, side ? 0 : 1);
        void prepare(front, side ? 0 : 1);
        if (painter) edges = plate.edges.map((edge) => painter.load(edge as HTMLCanvasElement));
        figure.after(...plate.edges);
        figure.after(raster);
        raster.style.display = 'none';
      }
      clearTimeout(later); later = window.setTimeout(() => void prepare(copy(figure), side), BACK_WAIT);
      goal = side; endsAt = performance.now() + TAB_MS;
      turnSound = true;
      clearTimeout(guard); guard = window.setTimeout(settle, GIVE_UP);
    },
    follow(tab) {
      if (!twin) return null;
      if (tab === goal) { settle(); return null; }
      // 그림을 준비할 때가 아니라 기계가 도는 첫 장면에 맞춰 소리를 낸다.
      if (turnSound) { turnSound = false; onTurn?.(); }
      const side = tab < .5 ? 0 : 1;
      if (side !== face && !faces[side]) show(copy(figure), side); // 그림이 아직 준비되지 않은 첫 장면만 기존 면을 쓴다
      const { left, top, right, bottom } = place(), high = bottom - top, thick = plate.edges[0].offsetHeight, half = thick / 2, angle = flipAngle(tab), lens = `perspective(${high * DISTANCE}px) translateZ(${-half}px)`;
      const picture = faces[side];
      if (picture && edges.length === 2 && painter?.paint(picture, edges[Math.sin(Math.PI * tab) >= 0 ? 1 : 0], { left, top, right, bottom }, thick, dotGrid(), tab, bulges[side])) {
        raster.style.display = 'block'; twin.style.opacity = '0';
        for (const edge of plate.edges) edge.style.visibility = 'hidden';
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
    dispose() { disposed = true; planVersion++; cancelWarm(); sizes.disconnect(); window.removeEventListener('resize', resize); settle(); prepared = []; painter?.dispose(); },
  };
}
