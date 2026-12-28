// 판을 실은 두꺼운 철판이 가로 굴대를 축으로 뒤집힌다. 굴대는 양옆의 톱니에 물려 있으므로 스스로 시간을 재지 않고,
// 장면마다 기계(machine.ts)가 건네는 탭 값만큼만 기운다. 그래서 톱니와 늘 함께 움직이고 함께 멎는다.
//
// 판 그림들은 화면에 놓인 자기 크기를 재서 그리므로 진짜 판은 돌리지 않는다. 앞면과 뒷면을 베껴 돌리고, 그동안 진짜 판은 감춰 둔다.
// 면은 굴대에서 두께의 반만큼 떨어져 돌고, 그 사이를 옆면이 잇는다. 옆으로 섰을 때는 옆면만 보인다.
import { TAB_MS, type Point } from './machine/shapes';

/** 보는 눈까지의 거리. 철판 높이의 몇 배인지 */
const DISTANCE = 3.2;
/** 옆으로 섰을 때의 면의 밝기와, 막 보이기 시작한 옆면의 밝기 */
const DARK = .3, EDGE_DARK = .45;
/** 기계가 더 그리지 못하게 되었을 때 진짜 판을 되돌려 놓을 때까지(ms) */
const GIVE_UP = TAB_MS * 3;

/** 탭 값(0=연구, 1=연습 대국)에서 보이는 면이 기운 각도(도). 0이면 정면이고, 반을 넘으면 뒷면이 보인다. 커지면 위가 뒤로 넘어간다 */
export const flipAngle = (tab: number) => 180 * tab - (tab < .5 ? 0 : 180);

/** angle도로 기운 철판이 화면에서 가리는 모양. 가운데에서 잰 볼록한 다각형이다(아래가 +). wide, high, thick은 철판의 크기다 */
export function outline(angle: number, wide: number, high: number, thick: number): Point[] {
  const a = angle * Math.PI / 180, away = high * DISTANCE, half = thick / 2;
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
  /** 지금 판이 side 쪽으로 넘어가고, change로 바뀐 판이 반대 면에서 나온다. change는 바로 부른다. 도는 중에 다시 부르면 그 자리에서 되돌아간다 */
  turn(change: () => void, side: 0 | 1): void;
  /** 다 뒤집힐 때까지 남은 시간(ms) */
  remaining(): number;
  /** 철판을 탭 값 tab만큼 기울이고, 그때 화면에서 가리는 다각형(CSS 픽셀)을 돌려준다. 돌고 있지 않으면 null */
  follow(tab: number): Point[] | null;
  /** 돌던 것을 치우고 진짜 판을 바로 보인다 */
  settle(): void;
}

/** figure는 철판과 판이 든 상자, plate는 철판의 자리(CSS 픽셀)와 위아래 옆면 */
export function createFlip(figure: HTMLElement, plate: { area(): { left: number; top: number; right: number; bottom: number }; edges: HTMLElement[] }): Flip {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  /** 돌고 있는 면과, 그것이 앞면(0)인지 뒷면(1)인지, 가는 쪽 */
  let twin: HTMLElement | null = null, face: 0 | 1 = 0, goal: 0 | 1 = 0, endsAt = 0, guard = 0;

  function show(next: HTMLElement, side: 0 | 1) {
    twin?.remove();
    twin = next; face = side;
    figure.after(next);
    figure.classList.add('flipped');
    const box = figure.getBoundingClientRect(), { top, bottom } = plate.area();
    next.style.transformOrigin = `50% ${(top + bottom) / 2 - box.top}px`;
  }
  function settle() {
    clearTimeout(guard);
    for (const edge of plate.edges) { edge.remove(); edge.style.transform = edge.style.filter = ''; }
    twin?.remove(); twin = null; endsAt = 0;
    figure.classList.remove('flipped');
  }

  return {
    turn(change, side) {
      if (reduce.matches) { change(); return; }
      if (twin) change();
      else {
        const front = copy(figure);
        change();
        show(front, side ? 0 : 1);
        figure.after(...plate.edges);
      }
      goal = side; endsAt = performance.now() + TAB_MS;
      clearTimeout(guard); guard = window.setTimeout(settle, GIVE_UP);
    },
    follow(tab) {
      if (!twin) return null;
      if (tab === goal) { settle(); return null; }
      const side = tab < .5 ? 0 : 1;
      if (side !== face) show(copy(figure), side); // 옆으로 선 순간에 면이 바뀐다
      const { left, top, right, bottom } = plate.area(), high = bottom - top, thick = plate.edges[0].offsetHeight, half = thick / 2, angle = flipAngle(tab), lens = `perspective(${high * DISTANCE}px) translateZ(${-half}px)`;
      twin.style.transform = `${lens} rotateX(${angle}deg) translateZ(${half}px)`;
      twin.style.filter = `brightness(${DARK + (1 - DARK) * Math.cos(angle * Math.PI / 180)})`;
      // 옆면은 앞뒷면이 바뀌는 동안에도 이어서 돈다. 보는 쪽을 등진 것은 보이지 않는다
      plate.edges.forEach((edge, i) => {
        const end = i ? 1 : -1;
        edge.style.transform = `${lens} rotateX(${180 * tab}deg) translateY(${end * high / 2}px) rotateX(${-end * 90}deg)`;
        edge.style.filter = `brightness(${EDGE_DARK + (1 - EDGE_DARK) * Math.abs(Math.sin(Math.PI * tab))})`;
      });
      return outline(angle, right - left, high, thick).map(([x, y]) => [(left + right) / 2 + x, (top + bottom) / 2 + y]);
    },
    remaining: () => Math.max(0, endsAt - performance.now()),
    settle,
  };
}
