// 욕실: 들어서면 세면대가 보이고, 한 컷 뒤 거울 앞이다. 거울 속 얼굴에 얻은 진리 수만큼 눈이 뜬다. 초록은 꿈에만 있는 색이므로, 눈의 초록이 아직 꿈속이라는 뜻이다.
import photo from '../assets/bathroom.webp';
import entrancePhoto from '../assets/washstand.webp';
import eyeUrl from '../assets/winged-heart/eye.png';
import { h } from './dom';
import { EYE_FRONT, EYE_SIZE, gazeFrame, stepGaze } from './eyeFrames';
import { eyeDelay, mirrorEyes } from './mirrorEyes';
import { recolorSheet } from './recolorSheet';
import { createRoomPhoto, type Placement } from './roomPhoto';

/** 눈 장면 하나의 길이(ms) */
const TICK = 70;
/** 욕실에 들어서서 거울 앞에 서기까지(ms) */
const ENTER = 1300;
/** 눈 없는 얼굴을 보여 주는 시간, 다 뜬 눈이 마주 보는 시간, 욕실이 어두워진 뒤 눈만 남아 있는 시간(ms) */
const BLANK = 1100, STARE = 2400, LINGER = 1900;
/** 눈이 하나도 없을 때 얼굴을 보여 주는 시간(ms) */
const EYELESS = 3400;

export interface Bathroom { el: HTMLElement; look(onDone: () => void): void; dispose(): void }

export function createBathroom(truth: number): Bathroom {
  const spots = mirrorEyes(truth);
  /** 장면 번호. -1은 아직 나지 않은 눈 */
  const frames = spots.map(() => -1);
  const canvas = h('canvas', { class: 'mirror-eyes', width: 1, height: 1, 'aria-hidden': 'true' });
  let place: Placement | null = null, sheet: HTMLCanvasElement | null = null;
  let pointer: { x: number; y: number } | null = null;
  let opened = 0, closing = false, disposed = false, timer = 0;
  const timers: number[] = [];
  const later = (run: () => void, ms: number) => { timers.push(window.setTimeout(() => { if (!disposed) run(); }, ms)); };

  const room = createRoomPhoto(photo, 0.5, (at) => {
    place = at;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = at.width; canvas.height = at.height;
    canvas.style.width = `${at.width / dpr}px`; canvas.style.height = `${at.height / dpr}px`;
    draw();
  });
  const entrance = createRoomPhoto(entrancePhoto, 0.5);
  const el = h('div', { class: 'bathroom' }, room.el, canvas, entrance.el);

  /** 눈 i의 화면 자리와 그림 배율(물리 픽셀) */
  function spotAt(i: number) {
    const { x, y, big } = spots[i], { left, top, scale } = place!;
    const zoom = big ? Math.max(2, Math.round(2 * scale)) : Math.max(1, Math.round(1.1 * scale));
    return { x: left + x * scale, y: top + y * scale, zoom };
  }
  function draw() {
    if (!place || !sheet) return;
    const context = canvas.getContext('2d')!;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    frames.forEach((frame, i) => {
      if (frame < 0) return;
      const { x, y, zoom } = spotAt(i), size = EYE_SIZE * zoom;
      context.drawImage(sheet!, frame * EYE_SIZE, 0, EYE_SIZE, EYE_SIZE, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    });
  }
  /** 커서를 본다. 커서를 모르면 정면 */
  function gazeOf(i: number): number {
    if (!pointer || !place) return EYE_FRONT;
    const dpr = window.devicePixelRatio || 1, at = spotAt(i);
    const dx = pointer.x * dpr - at.x, dy = pointer.y * dpr - at.y;
    return Math.hypot(dx, dy) < EYE_SIZE * at.zoom / 2 ? EYE_FRONT : gazeFrame(dx, dy);
  }
  function tick() {
    const before = frames.join();
    frames.forEach((frame, i) => {
      if (closing) { if (frame >= 0) frames[i] = Math.min(frame, EYE_FRONT) - 1; }
      else if (i >= opened) return;
      else frames[i] = frame < EYE_FRONT ? frame + 1 : stepGaze(frame, gazeOf(i));
    });
    if (frames.join() !== before) draw();
  }
  const follow = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; };
  window.addEventListener('pointermove', follow);
  void recolorSheet(eyeUrl, '--bg').then((loaded) => { sheet = loaded; draw(); }).catch(() => { /* 눈이 없어도 돌아갈 수 있다 */ });

  /** 거울 앞. 눈이 다 뜨고 욕실이 어두워진 뒤 onDone을 부른다. */
  function atMirror(onDone: () => void) {
    const leave = () => {
      el.classList.add('fading');
      later(() => { closing = true; }, spots.length ? LINGER : 0);
      later(onDone, spots.length ? LINGER + TICK * (EYE_FRONT + 3) : 1300);
    };
    if (!spots.length) { later(leave, EYELESS); return; }
    const next = () => {
      opened++;
      if (opened < spots.length) later(next, eyeDelay(opened - 1));
      else later(leave, STARE);
    };
    later(next, BLANK);
  }

  return {
    el,
    look(onDone) {
      timer = window.setInterval(tick, TICK);
      later(() => { entrance.el.remove(); atMirror(onDone); }, ENTER);
    },
    dispose() {
      disposed = true;
      window.clearInterval(timer);
      timers.forEach(clearTimeout);
      window.removeEventListener('pointermove', follow);
      room.dispose();
      entrance.dispose();
      el.remove();
    },
  };
}
