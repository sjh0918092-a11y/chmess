// 도전 중 판 바깥의 어둠에서 떴다 감기는 악마의 눈.
// 개안의 눈과 같은 그림이지만 표준 초록으로 그려 판 위의 눈(밝은색)과 구분한다.
// 글자보다 위에 그리되 판(종이)·수순·상단 바와는 겹치지 않는다. 규칙 글은 덮을 수 있다.
import eyeUrl from '../assets/winged-heart/eye.png';
import { h } from './dom';
import { EYE_FRONT, EYE_SIZE, gazeFrame, stepGaze } from './eyeFrames';
import { recolorSheet } from './recolorSheet';
import { overlaps, pickScale, pickSpot, watcherCount, type Mood, type Rect } from './watcherRules';

/** 장면 하나의 길이(ms). 판 위의 눈보다 천천히 뜬다. */
const TICK = 80;
/** 새로 뜬 눈이 적어도 떠 있는 시간(ms) */
const MIN_LIFE = 900;
/** 판·수순과 띄우는 간격, 눈끼리 띄우는 간격(그림 픽셀) */
const MARGIN = 3, APART = 10;
/** 수순이 곧 늘어날 자리로 비워 두는 높이(CSS 픽셀, 두 줄) */
const NEXT_ROWS = 84;

/** 장면 1~12의 눈동자 중심(그림 픽셀)과 반지름. 감은 장면 0에는 없다. */
const PUPILS = [
  [16.5, 16], [16.5, 16], [16.5, 16], [16.5, 16],
  [16.5, 24], [10.5, 22], [9, 16], [11, 11], [16.5, 9.5], [21, 11], [23, 16], [21.5, 22],
] as const;
const PUPIL_RADIUS = 5.7;

/** 작게 그리면 눈동자의 흰 점들이 지저분해 보이므로 눈동자를 한 가지 색으로 채운다. 눈 바깥(투명)은 칠하지 않는다. */
function fillPupils(sheet: HTMLCanvasElement) {
  const context = sheet.getContext('2d')!;
  context.globalCompositeOperation = 'source-atop';
  context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  PUPILS.forEach(([cx, cy], i) => {
    for (let y = 0; y < EYE_SIZE; y++) for (let x = 0; x < EYE_SIZE; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= PUPIL_RADIUS ** 2) context.fillRect((i + 1) * EYE_SIZE + x, y, 1, 1);
    }
  });
}

/** size는 화면에 그리는 한 변(EYE_SIZE의 1~3배) */
interface Eye { x: number; y: number; size: number; frame: number; born: number; closeAt: number; closing: boolean }

export interface Watchers {
  set(mood: Mood, soul: number, danger: boolean): void;
  dispose(): void;
}

const between = (a: number, b: number) => a + Math.random() * (b - a);

export function createWatchers(screen: HTMLElement): Watchers {
  // 좁은 화면에는 판 바깥 자리가 없다.
  if (!matchMedia('(min-width: 1000px)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return { set() {}, dispose() {} };
  }
  const canvas = h('canvas', { class: 'watchers', 'aria-hidden': 'true' });
  const context = canvas.getContext('2d')!;
  screen.prepend(canvas);

  let sheet: HTMLCanvasElement | null = null;
  let eyes: Eye[] = [];
  let mood: Mood = 'waiting', target = 0, nextSpawn = 0;
  let pointer: { x: number; y: number } | null = null;
  /** CSS 픽셀 하나에 들어가는 그림 픽셀 수 */
  let unit = 1;
  let disposed = false;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const scale = Math.max(1, Math.round(dpr * window.innerHeight / 1080)); // 가장 작은 눈의 그림 한 픽셀이 차지하는 물리 픽셀 수
    unit = dpr / scale;
    canvas.width = Math.floor(window.innerWidth * unit); canvas.height = Math.floor(window.innerHeight * unit);
    canvas.style.width = `${canvas.width / unit}px`; canvas.style.height = `${canvas.height / unit}px`;
    eyes = [];
  }

  function blockedRects(): Rect[] {
    const rects = [...screen.querySelectorAll('.topbar, .paper, .moves-head, .mpair, .move-nav')].map((node) => {
      const r = node.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    });
    const rows = screen.querySelectorAll('.mpair'), last = rows[rows.length - 1] ?? screen.querySelector('.moves-head');
    if (last) {
      const r = last.getBoundingClientRect();
      rects.push({ left: r.left, right: r.right, top: r.bottom, bottom: r.bottom + NEXT_ROWS });
    }
    return rects.map((r) => ({
      left: r.left * unit - MARGIN, top: r.top * unit - MARGIN, right: r.right * unit + MARGIN, bottom: r.bottom * unit + MARGIN,
    }));
  }

  /** 내 차례에는 마우스를, 악마 차례에는 판을, 지면 나를(정면) 본다. */
  function gazeOf(eye: Eye): number {
    if (mood === 'lost') return EYE_FRONT;
    let at = mood === 'waiting' ? pointer : null;
    if (!at) {
      const r = (screen.querySelector('.board-wrap') ?? screen).getBoundingClientRect();
      at = { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    }
    const dx = at.x * unit - eye.x - eye.size / 2, dy = at.y * unit - eye.y - eye.size / 2;
    return Math.hypot(dx, dy) < eye.size / 2 ? EYE_FRONT : gazeFrame(dx, dy);
  }

  function spawn(now: number) {
    const taken = eyes.map((e) => ({
      left: e.x - APART, top: e.y - APART, right: e.x + e.size + APART, bottom: e.y + e.size + APART,
    }));
    const blocked = [...blockedRects(), ...taken];
    // 큰 눈이 들어갈 자리가 없으면 한 단계씩 작은 눈으로
    for (let scale = pickScale(); scale > 0; scale--) {
      const size = EYE_SIZE * scale, spot = pickSpot(canvas.width, canvas.height, size, blocked);
      if (!spot) continue;
      eyes.push({ ...spot, size, frame: 0, born: now, closeAt: now + between(3000, 7000), closing: false });
      return;
    }
  }

  function tick() {
    if (!sheet) return;
    const now = performance.now();
    const before = eyes.map((e) => e.frame).join() + eyes.length;
    for (const eye of eyes) {
      if (now >= eye.closeAt && mood !== 'lost') eye.closing = true;
      if (eye.closing) eye.frame = Math.min(eye.frame, EYE_FRONT) - 1;
      else if (eye.frame < EYE_FRONT) eye.frame++;
      else eye.frame = stepGaze(eye.frame, gazeOf(eye));
    }
    eyes = eyes.filter((e) => e.frame >= 0);

    const open = eyes.filter((e) => !e.closing);
    if (open.length > target) {
      // 오래된 눈부터 하나씩 감는다
      const oldest = open[0];
      if (now - oldest.born >= MIN_LIFE) oldest.closing = true;
    } else if (open.length < target && now >= nextSpawn) {
      spawn(now);
      // 내 차례에 한두 개만 떠 있을 때는 드물게, 많을 때는 자주 갈아 뜬다
      nextSpawn = mood === 'waiting' ? now + between(4000, 9000) / target : now;
    }
    if (eyes.map((e) => e.frame).join() + eyes.length === before) return;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const e of eyes) context.drawImage(sheet, e.frame * EYE_SIZE, 0, EYE_SIZE, EYE_SIZE, e.x, e.y, e.size, e.size);
  }

  const onPointer = (e: PointerEvent) => { pointer = { x: e.clientX, y: e.clientY }; };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer);
  const timer = window.setInterval(tick, TICK);
  // 어둠을 거치면 먹색과 바탕색이 뒤바뀌므로 흰자를 먹색으로, 눈동자를 바탕색으로 칠한다.
  void recolorSheet(eyeUrl, '--ink', '--bg').then((loaded) => { if (disposed) return; fillPupils(loaded); sheet = loaded; }).catch(() => { /* 없어도 둘 수 있다 */ });

  return {
    set(next, soul, danger) {
      if (next !== mood) nextSpawn = next === 'waiting' ? performance.now() + between(1000, 3000) : 0;
      mood = next;
      target = watcherCount(next, soul, danger);
      // 수순이 늘어나 겹치게 된 눈은 감는다
      const blocked = blockedRects();
      for (const eye of eyes) if (overlaps(eye.x, eye.y, eye.size, blocked)) eye.closing = true;
    },
    dispose() {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      canvas.remove();
    },
  };
}
