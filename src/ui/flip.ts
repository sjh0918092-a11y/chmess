// 판을 실은 철판이 가로 굴대를 축으로 뒤집힌다. 탭의 톱니 막대와 같은 박자로, 살짝 뒤로 당겼다가 조금 지나쳐서 걸린다.
//
// 판 그림들은 화면에 놓인 자기 크기를 재서 그리므로 진짜 판은 돌리지 않는다. 앞면과 뒷면을 베껴 돌리고, 그동안 진짜 판은 감춰 둔다.
import { TAB_MS, tabEase } from './machine/shapes';

/** 보는 눈까지의 거리. 철판 높이의 몇 배인지 */
const DISTANCE = 3.2;
/** 옆으로 섰을 때의 밝기 */
const DARK = .3;
const STEP = 1000 / 60;

/** 철판이 반 바퀴의 반을 돌아 옆으로 서는 때(ms). 이때 앞면과 뒷면이 바뀐다 */
export const EDGE_MS = (() => { let t = 0; while (tabEase(t) < .5) t++; return t; })();

/** t(ms)에 보이는 면이 기운 각도(도). 0이면 정면이고, 앞면은 +90까지 넘어가고 뒷면은 -90에서 온다 */
export const flipAngle = (t: number) => 180 * tabEase(t) - (t < EDGE_MS ? 0 : 180);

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
  /** 돌던 것을 치우고 진짜 판을 바로 보인다 */
  settle(): void;
}

/** figure는 철판과 판이 든 상자, area는 철판의 자리(CSS 픽셀) */
export function createFlip(figure: HTMLElement, area: () => { top: number; bottom: number }): Flip {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let twin: HTMLElement | null = null, motion: Animation | null = null, back = false, endsAt = 0;
  /** 뒷면이 나오는 중에 또 바뀌면, 다 나온 다음 그 방향으로 한 번 더 돈다 */
  let again: 0 | 1 | null = null;

  function swing(face: HTMLElement, from: number, to: number, side: 0 | 1, done: () => void) {
    twin?.remove();
    twin = face;
    figure.after(face);
    figure.classList.add('flipped');
    const box = figure.getBoundingClientRect(), { top, bottom } = area(), away = (bottom - top) * DISTANCE;
    face.style.transformOrigin = `50% ${(top + bottom) / 2 - box.top}px`;
    const n = Math.ceil((to - from) / STEP);
    motion = face.animate(Array.from({ length: n + 1 }, (_, i) => {
      // 끝 장면이 다음 면으로 넘어가지 않게 바로 앞에서 멈춘다
      const angle = flipAngle(Math.min(from + (to - from) * i / n, to - (to === EDGE_MS ? .01 : 0)));
      return { transform: `perspective(${away}px) rotateX(${side ? angle : -angle}deg)`, filter: `brightness(${DARK + (1 - DARK) * Math.cos(angle * Math.PI / 180)})` };
    }), { duration: to - from, fill: 'forwards' });
    motion.onfinish = done;
  }
  function start(front: HTMLElement, side: 0 | 1) {
    back = false; endsAt = performance.now() + TAB_MS;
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
    remaining: () => Math.max(0, endsAt - performance.now()) + (again === null ? 0 : TAB_MS),
    settle,
  };
}
