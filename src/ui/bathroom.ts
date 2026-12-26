// 욕실: 들어서면 세면대가 보이고, 한 컷 뒤 거울 앞이다. 진리 수만큼 눈이 뜬다. 진리는 처음부터 하나라 눈도 적어도 하나다.
// 눈은 욕실처럼 회색이다가, 욕실이 어두워지면 초록으로 물든다. 초록은 꿈에만 있는 색이므로 아직 꿈속이라는 뜻이다.
import photo from '../assets/bathroom.webp';
import entrancePhoto from '../assets/washstand.webp';
import eyeUrl from '../assets/winged-heart/eye.png';
import { h } from './dom';
import { EYE_FRONT, EYE_SIZE, gazeFrame, stepGaze } from './eyeFrames';
import { eyeDelays, mirrorEyes } from './mirrorEyes';
import { recolorSheet } from './recolorSheet';
import { createRoomPhoto, type Placement } from './roomPhoto';

/** 눈 장면 하나의 길이(ms) */
const TICK = 70;
/** 욕실에 들어서서 거울 앞에 서기까지(ms) */
const ENTER = 1300;
/** 눈이 뜨기 전의 얼굴을 보여 주는 시간, 다 뜬 눈이 마주 보는 시간, 욕실이 어두워진 뒤 눈만 남아 있는 시간(ms) */
const BLANK = 1100, STARE = 2400, LINGER = 1900;
/** 욕실이 어두워지며 눈이 초록으로 물드는 시간(ms). CSS .bathroom .room-photo와 같다. */
const TURN = 1200;

export interface Bathroom { el: HTMLElement; look(onDone: () => void): void; dispose(): void }

export function createBathroom(truth: number): Bathroom {
  const spots = mirrorEyes(truth), delays = eyeDelays(truth);
  /** 장면 번호. -1은 아직 나지 않은 눈 */
  const frames = spots.map(() => -1);
  const canvas = h('canvas', { class: 'mirror-eyes', width: 1, height: 1, 'aria-hidden': 'true' });
  let place: Placement | null = null, gray: HTMLCanvasElement | null = null, green: HTMLCanvasElement | null = null;
  /** 초록으로 물들기 시작한 시각. 0이면 아직 회색 */
  let turnedAt = 0;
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
    const zoom = Math.max(1, Math.floor((big ? 1.5 : .8) * scale));
    return { x: left + x * scale, y: top + y * scale, zoom };
  }
  function draw() {
    if (!place || !gray || !green) return;
    const context = canvas.getContext('2d')!;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = false;
    const turned = turnedAt ? Math.min(1, (performance.now() - turnedAt) / TURN) : 0;
    for (const [sheet, alpha] of [[gray, 1], [green, turned]] as const) if (alpha) {
      context.globalAlpha = alpha;
      frames.forEach((frame, i) => {
        if (frame < 0) return;
        const { x, y, zoom } = spotAt(i), size = EYE_SIZE * zoom;
        context.drawImage(sheet, frame * EYE_SIZE, 0, EYE_SIZE, EYE_SIZE, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
      });
    }
    context.globalAlpha = 1;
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
    if (frames.join() !== before || (turnedAt && performance.now() - turnedAt < TURN + 2 * TICK)) draw();
  }
  const follow = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; };
  window.addEventListener('pointermove', follow);
  void Promise.all([recolorSheet(eyeUrl, '#8a8a8a', '#0c0c0c'), recolorSheet(eyeUrl, '--bg')]).then((loaded) => { [gray, green] = loaded; draw(); }).catch(() => { /* 눈이 없어도 돌아갈 수 있다 */ });

  /** 거울 앞. 눈이 다 뜨고 욕실이 어두워진 뒤 onDone을 부른다. */
  function atMirror(onDone: () => void) {
    const leave = () => {
      el.classList.add('fading');
      turnedAt = performance.now();
      later(() => { closing = true; }, LINGER);
      later(onDone, LINGER + TICK * (EYE_FRONT + 3));
    };
    const next = () => {
      opened++;
      if (opened < spots.length) later(next, delays[opened - 1]);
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
