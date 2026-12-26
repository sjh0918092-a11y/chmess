// 눈꺼풀: 화면 위아래에서 검은 눈꺼풀이 내려와 감기고, 다시 떠진다.
// 화면 전환과 따로 문서에 붙어 있어, 감은 채로 화면을 바꾼 뒤 다음 화면에서 뜰 수 있다.
import { h } from './dom';

/** [시각(ms), 뜬 정도(0=감음, 1=다 뜸)] */
type Key = readonly [number, number];
/** 한 번에 감기고, 감은 채로 잠깐 머문다. */
export const CLOSE_KEYS: readonly Key[] = [[0, 1], [900, 0], [1200, 0]];
/** 감은 채로 잠깐 있다가, 가늘게 떴다 감고 다시 뜬다. */
export const OPEN_KEYS: readonly Key[] = [[0, 0], [350, 0], [650, .32], [900, .1], [1600, 1]];

/** 도전에 들어갈 때 감기, 나올 때 뜨기. 자주 보게 되므로 짧게 한다. */
export const QUICK_CLOSE_KEYS: readonly Key[] = [[0, 1], [450, 0], [700, 0]];
export const QUICK_OPEN_KEYS: readonly Key[] = [[0, 0], [150, 0], [750, 1]];
/** 잠에서 깰 때. 어둠 속에 잠깐 머문 뒤 한 번에 뜬다. 두 번째부터는 짧게 한다. */
export const WAKE_KEYS: readonly Key[] = [[0, 0], [800, 0], [1900, 1]];
export const QUICK_WAKE_KEYS: readonly Key[] = [[0, 0], [400, 0], [1200, 1]];
/** 지고 나서 화면이 암전되는 시간(ms). 음악도 이 동안 줄어든다. 두 번째부터는 짧게 한다. */
export const BLACKOUT = 1800, QUICK_BLACKOUT = 1200;
/** 감은 눈 속의 화면이 어둠에서 떠오르는 시간, 다시 어둠에 잠기는 시간(ms) */
const SURFACE = 800, SINK = 350;
/** 다시 잠들 때 꿈이 떠오르는 시간(ms) */
const DREAM = 1500;

/** 시각 ms에서 눈을 뜬 정도 */
export function openness(keys: readonly Key[], ms: number): number {
  const i = keys.findIndex(([at]) => at > ms);
  if (i < 0) return keys[keys.length - 1][1];
  if (i === 0) return keys[0][1];
  const [t0, a] = keys[i - 1], [t1, b] = keys[i];
  const t = (ms - t0) / (t1 - t0);
  return a + (b - a) * t * t * (3 - 2 * t);
}

/** 눈꼬리 쪽이 얼마나 먼저 감기는지. 클수록 가운데만 남는다. */
const CURVE = .8;
/** 눈꺼풀 끝의 디더링 폭(칸) */
const SOFT = 10;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const BLACK = 0xff000000;

let active: { el: HTMLCanvasElement; frame: number; until: number } | null = null;

/** 눈꺼풀을 바로 치운다. */
export function clearEyelids() {
  if (!active) return;
  cancelAnimationFrame(active.frame);
  active.el.remove();
  active = null;
}

/** 움직임이 끝날 때까지 남은 시간(ms) */
export function eyelidsRemaining(): number {
  return active ? Math.max(0, active.until - performance.now()) : 0;
}

function run(keys: readonly Key[], onDone: () => void) {
  clearEyelids();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { onDone(); return; }
  // 640×360 가상 화면의 한 칸과 비슷한 크기의 점으로 그린다.
  const cell = Math.max(2, Math.round(Math.min(window.innerWidth / 640, window.innerHeight / 360)));
  const width = Math.ceil(window.innerWidth / cell), height = Math.ceil(window.innerHeight / cell);
  const el = h('canvas', { class: 'eyelids', width, height, 'aria-hidden': 'true' });
  const ctx = el.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  const pixels = new Uint32Array(image.data.buffer);
  // 다 떴을 때 눈꼬리(화면 양 끝)까지 디더링 없이 비는 높이
  const full = (height / 2 + SOFT) / (1 - CURVE);

  function draw(open: number) {
    const middle = full * open * open;
    for (let x = 0; x < width; x++) {
      const u = (2 * x + 1) / width - 1;
      const half = middle * (1 - CURVE * u * u);
      for (let y = 0; y < height; y++) {
        const inside = half - Math.abs(y + .5 - height / 2);
        const lid = inside <= 0 || inside / SOFT < (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;
        pixels[y * width + x] = lid ? BLACK : 0;
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  const start = performance.now();
  const total = keys[keys.length - 1][0];
  const state = active = { el, frame: 0, until: start + total };
  const tick = () => {
    const ms = performance.now() - start;
    draw(openness(keys, ms));
    if (ms < total) state.frame = requestAnimationFrame(tick);
    else onDone();
  };
  draw(keys[0][1]);
  document.body.append(el);
  state.frame = requestAnimationFrame(tick);
}

/** 눈을 감는다. 끝나면 감은 채로 남으므로 다음 화면에서 clearEyelids나 openEyes를 부른다. */
export const closeEyes = (onDone: () => void) => run(CLOSE_KEYS, onDone);
/** 감은 상태에서 눈을 뜨고, 다 뜨면 치운다. */
export const openEyes = () => run(OPEN_KEYS, clearEyelids);
/** 화면 전체를 덮은 어둠의 불투명도를 바꾼다. 끝나도 남아 있으므로 onDone에서 치우거나 이어 간다. */
function fade(from: number, to: number, duration: number, onDone: () => void) {
  clearEyelids();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { onDone(); return; }
  const el = h('canvas', { class: 'eyelids', width: 1, height: 1, 'aria-hidden': 'true' });
  el.style.background = '#000';
  el.style.opacity = String(from);
  const start = performance.now();
  const state = active = { el, frame: 0, until: start + duration };
  const tick = () => {
    const t = Math.min(1, Math.max(0, (performance.now() - start) / duration));
    el.style.opacity = String(from + (to - from) * t);
    if (t < 1) state.frame = requestAnimationFrame(tick);
    else onDone();
  };
  document.body.append(el);
  state.frame = requestAnimationFrame(tick);
}

/** 눈을 감으면 그 어둠 속에서 화면이 떠오른다. 눈은 뜨지 않는다. change는 다 감았을 때 부른다. */
export const enterClosedEyes = (change: () => void, onDone: () => void) => run(QUICK_CLOSE_KEYS, () => {
  change();
  fade(1, 0, SURFACE, () => { clearEyelids(); onDone(); });
});
/** 깨어 있다가 천천히 다시 잠든다. 감은 어둠 속에서 꿈이 떠오른다. change는 다 감았을 때 부른다. */
export const fallAsleep = (change: () => void, onDone: () => void) => run(CLOSE_KEYS, () => {
  change();
  fade(1, 0, DREAM, () => { clearEyelids(); onDone(); });
});
/** 방에서 욕실로. 잠깐 깜깜해졌다가 밝아진다. change는 다 어두워졌을 때 부른다. */
export const walkAway = (change: () => void, onDone: () => void) => fade(0, 1, 600, () => {
  change();
  fade(1, 0, SURFACE, () => { clearEyelids(); onDone(); });
});
/** 이미 깜깜한 데서 꿈이 떠오른다. */
export const sinkIntoDream = (change: () => void, onDone: () => void) => fade(1, 1, 300, () => {
  change();
  fade(1, 0, DREAM, () => { clearEyelids(); onDone(); });
});
/** 꿈이 암전되고, 눈을 뜨면 방이다. change는 다 어두워졌을 때 부른다. */
export const wakeFromDream = (quick: boolean) => (change: () => void, onDone: () => void) =>
  fade(0, 1, quick ? QUICK_BLACKOUT : BLACKOUT, () => {
    change();
    run(quick ? QUICK_WAKE_KEYS : WAKE_KEYS, () => { clearEyelids(); onDone(); });
  });
/** 천천히 암전된다. 끝나도 깜깜한 채로 남는다. */
export const blackOut = (onDone: () => void) => fade(0, 1, BLACKOUT, onDone);
/** 이미 깜깜한 데서 눈을 뜨면 방이다. 잠에서 깰 때와 같다. */
export const openInRoom = (onDone: () => void) => run(WAKE_KEYS, () => { clearEyelids(); onDone(); });
/** 감은 눈 속의 화면이 어둠에 잠기고, 눈을 뜨면 바깥이다. change는 다 잠겼을 때 부른다. */
export const leaveClosedEyes = (change: () => void, onDone: () => void) => fade(0, 1, SINK, () => {
  change();
  run(QUICK_OPEN_KEYS, () => { clearEyelids(); onDone(); });
});
