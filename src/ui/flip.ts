// 판을 실은 두꺼운 철판이 가로 굴대를 축으로 뒤집힌다. 탭의 톱니 막대와 같은 박자로, 살짝 뒤로 당겼다가 조금 지나쳐서 걸린다.
//
// 판 그림들은 화면에 놓인 자기 크기를 재서 그리므로 진짜 판은 돌리지 않는다. 앞면과 뒷면을 베껴 돌리고, 그동안 진짜 판은 감춰 둔다.
// 면은 굴대에서 두께의 반만큼 떨어져 돌고, 그 사이를 옆면이 잇는다. 옆으로 섰을 때는 옆면만 보인다.
import { TAB_MS, tabEase, type Point } from './machine/shapes';

/** 보는 눈까지의 거리. 철판 높이의 몇 배인지 */
const DISTANCE = 3.2;
/** 옆으로 섰을 때의 면의 밝기와, 막 보이기 시작한 옆면의 밝기 */
const DARK = .3, EDGE_DARK = .45;
const STEP = 1000 / 60;

/** 철판이 반 바퀴의 반을 돌아 옆으로 서는 때(ms). 이때 앞면과 뒷면이 바뀐다 */
export const EDGE_MS = (() => { let t = 0; while (tabEase(t) < .5) t++; return t; })();

/** t(ms)에 보이는 면이 기운 각도(도). 0이면 정면이고, 앞면은 +90까지 넘어가고 뒷면은 -90에서 온다 */
export const flipAngle = (t: number) => 180 * tabEase(t) - (t < EDGE_MS ? 0 : 180);

/** angle도로 기운 철판이 화면에서 가리는 모양. 가운데에서 잰 볼록한 다각형이다(아래가 +). wide, high, thick은 철판의 크기, side는 도는 방향이다 */
export function outline(angle: number, wide: number, high: number, thick: number, side: 0 | 1): Point[] {
  const a = (side ? angle : -angle) * Math.PI / 180, away = high * DISTANCE, half = thick / 2;
  const corners = [-1, 1].flatMap((end) => [half, -half].flatMap((z) => { // 앞면과 뒷면의 모서리. 면은 굴대에서 두께의 반만큼 떨어져 있다
    const y = end * high / 2, near = away / (away + half - y * Math.sin(a) - z * Math.cos(a));
    return [-1, 1].map((x): Point => [x * wide / 2 * near, (y * Math.cos(a) - z * Math.sin(a)) * near]);
  }));
  // 바깥을 두르는 점만 남긴다
  corners.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const chain = (points: Point[]) => points.reduce<Point[]>((made, p) => {
    for (let n = made.length; n > 1 && (made[n - 1][0] - made[n - 2][0]) * (p[1] - made[n - 2][1]) <= (made[n - 1][1] - made[n - 2][1]) * (p[0] - made[n - 2][0]); n--) made.pop();
    return [...made, p];
  }, []).slice(0, -1);
  return [...chain(corners), ...chain([...corners].reverse())];
}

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
  /** 지금 판이 넘어가고, change로 바뀐 판이 뒷면에서 나온다. change는 바로 부른다. side는 도는 방향이다 */
  turn(change: () => void, side: 0 | 1): void;
  /** 다 뒤집힐 때까지 남은 시간(ms) */
  remaining(): number;
  /** 도는 철판이 지금 화면에서 가리는 다각형(CSS 픽셀). 돌고 있지 않으면 null */
  covers(): Point[] | null;
  /** 돌던 것을 치우고 진짜 판을 바로 보인다 */
  settle(): void;
}

/** figure는 철판과 판이 든 상자, plate는 철판의 자리(CSS 픽셀)와 위아래 옆면 */
export function createFlip(figure: HTMLElement, plate: { area(): { left: number; top: number; right: number; bottom: number }; edges: HTMLElement[] }): Flip {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let twin: HTMLElement | null = null, motion: Animation | null = null, rims: Animation[] = [], back = false, endsAt = 0, turning: 0 | 1 = 0;
  /** 뒷면이 나오는 중에 또 바뀌면, 다 나온 다음 그 방향으로 한 번 더 돈다 */
  let again: 0 | 1 | null = null;

  function swing(face: HTMLElement, from: number, to: number, side: 0 | 1, done: () => void) {
    twin?.remove();
    twin = face;
    figure.after(face);
    figure.classList.add('flipped');
    const box = figure.getBoundingClientRect(), { top, bottom } = plate.area(), away = (bottom - top) * DISTANCE, half = plate.edges[0].offsetHeight / 2;
    face.style.transformOrigin = `50% ${(top + bottom) / 2 - box.top}px`;
    const n = Math.ceil((to - from) / STEP);
    motion = face.animate(Array.from({ length: n + 1 }, (_, i) => {
      // 끝 장면이 다음 면으로 넘어가지 않게 바로 앞에서 멈춘다
      const angle = flipAngle(Math.min(from + (to - from) * i / n, to - (to === EDGE_MS ? .01 : 0)));
      return { transform: `perspective(${away}px) translateZ(${-half}px) rotateX(${side ? angle : -angle}deg) translateZ(${half}px)`, filter: `brightness(${DARK + (1 - DARK) * Math.cos(angle * Math.PI / 180)})` };
    }), { duration: to - from, fill: 'forwards' });
    motion.onfinish = done;
  }
  /** 옆면은 앞뒷면이 바뀌는 동안에도 이어서 돈다. 보는 쪽을 등진 것은 보이지 않는다 */
  function roll(side: 0 | 1) {
    rims.forEach((a) => a.cancel());
    figure.after(...plate.edges);
    const { top, bottom } = plate.area(), high = bottom - top, half = plate.edges[0].offsetHeight / 2, n = Math.ceil(TAB_MS / STEP);
    rims = plate.edges.map((edge, i) => {
      const end = i ? 1 : -1;
      return edge.animate(Array.from({ length: n + 1 }, (_, k) => {
        const turned = 180 * tabEase(TAB_MS * k / n), angle = side ? turned : -turned;
        return {
          transform: `perspective(${high * DISTANCE}px) translateZ(${-half}px) rotateX(${angle}deg) translateY(${end * high / 2}px) rotateX(${-end * 90}deg)`,
          filter: `brightness(${EDGE_DARK + (1 - EDGE_DARK) * Math.abs(Math.sin(turned * Math.PI / 180))})`,
        };
      }), { duration: TAB_MS, fill: 'forwards' });
    });
  }
  function start(front: HTMLElement, side: 0 | 1) {
    back = false; turning = side; endsAt = performance.now() + TAB_MS;
    roll(side);
    swing(front, 0, EDGE_MS, side, () => {
      back = true;
      swing(copy(figure), EDGE_MS, TAB_MS, side, () => {
        const next = again, shown = twin;
        settle();
        if (next !== null && shown) start(shown, next);
      });
    });
  }
  function settle() {
    if (motion) { motion.onfinish = null; motion.cancel(); motion = null; }
    rims.forEach((a) => a.cancel()); rims = [];
    for (const edge of plate.edges) edge.remove();
    twin?.remove(); twin = null; again = null; endsAt = 0;
    figure.classList.remove('flipped');
  }

  return {
    turn(change, side) {
      if (reduce.matches) { change(); return; }
      if (twin) { if (back) again = side; change(); return; } // 아직 앞면이면 바뀐 판이 그대로 뒷면에 실린다
      const front = copy(figure);
      change();
      start(front, side);
    },
    covers() {
      if (!motion) return null;
      const { left, top, right, bottom } = plate.area(), t = (back ? EDGE_MS : 0) + Number(motion.currentTime ?? 0);
      return outline(flipAngle(back ? t : Math.min(t, EDGE_MS - .01)), right - left, bottom - top, plate.edges[0].offsetHeight, turning)
        .map(([x, y]) => [(left + right) / 2 + x, (top + bottom) / 2 + y]);
    },
    remaining: () => Math.max(0, endsAt - performance.now()) + (again === null ? 0 : TAB_MS),
    settle,
  };
}
