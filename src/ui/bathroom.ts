// 욕실: 들어서면 세면대가 보이고, look을 부르면 뚝 끊겨 거울 앞이다. 진리 수만큼 눈이 뜬다. 진리는 처음부터 하나라 눈도 적어도 하나다.
// 눈들은 커서를 쫓다가, 플레이어가 눈을 감으려 하면 모두 정면을 보며 초록으로 물들고 눈꺼풀과 함께 감긴다.
// 초록은 꿈에만 있는 색이므로 아직 꿈속이라는 뜻이다.
import photo from '../assets/bathroom.webp';
import entrancePhoto from '../assets/washstand.webp';
import eyeUrl from '../assets/winged-heart/eye.png';
import { h } from './dom';
import { EYE_FRONT, EYE_SIZE, gazeFrame, stepGaze } from './eyeFrames';
import { eyeDelays, mirrorEyes } from './mirrorEyes';
import { CLOSE_KEYS, openness } from './eyelids';
import { recolorSheet } from './recolorSheet';
import { createRoomPhoto, type Placement } from './roomPhoto';

/** 눈 장면 하나의 길이(ms) */
const TICK = 70;
/** 눈이 뜨기 전의 얼굴을 보여 주는 시간, 다 뜬 눈이 커서를 쫓다가 눈을 감을 수 있게 되기까지의 시간(ms) */
const BLANK = 1100, STARE = 1500;
/** 물든 눈의 초록. 바탕색(--bg)은 채도가 낮아 회색 눈과 거의 구분되지 않으므로 여기서만 선명한 초록을 쓴다 */
const DREAM_GREEN = '#87a451';
/** 정면을 보는 눈이 초록으로 물드는 시간, 그대로 마주 보다가 감기까지의 시간(ms) */
const TURN = 700, FACE = 1000;

export interface Bathroom {
  el: HTMLElement;
  /** 거울 앞에 선다. 눈이 다 뜨면 onReady. 눈들은 그 뒤로도 계속 커서를 쫓는다. */
  look(onReady: () => void): void;
  /** 모든 눈이 정면을 본다. 마주 본 뒤 onDone */
  face(onDone: () => void): void;
  /** 눈꺼풀(CLOSE_KEYS)이 감기는 데 맞춰 눈들도 감긴다. 눈꺼풀이 덮은 곳은 눈꺼풀이 가린다. */
  shut(): void;
  dispose(): void;
}

export function createBathroom(truth: number): Bathroom {
  const spots = mirrorEyes(truth), delays = eyeDelays(truth);
  /** 장면 번호. -1은 아직 나지 않은 눈 */
  const frames = spots.map(() => -1);
  const canvas = h('canvas', { class: 'mirror-eyes', width: 1, height: 1, 'aria-hidden': 'true' });
  let place: Placement | null = null, gray: HTMLCanvasElement | null = null, green: HTMLCanvasElement | null = null;
  /** 초록으로 물들기 시작한 시각. 0이면 아직 회색 */
  let turnedAt = 0;
  let pointer: { x: number; y: number } | null = null;
  let opened = 0, facing = false, shutAt = 0, disposed = false, timer = 0;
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
    if (facing || !pointer || !place) return EYE_FRONT;
    const dpr = window.devicePixelRatio || 1, at = spotAt(i);
    const dx = pointer.x * dpr - at.x, dy = pointer.y * dpr - at.y;
    return Math.hypot(dx, dy) < EYE_SIZE * at.zoom / 2 ? EYE_FRONT : gazeFrame(dx, dy);
  }
  function tick() {
    const before = frames.join();
    frames.forEach((frame, i) => {
      if (i >= opened) return;
      if (shutAt) frames[i] = Math.min(EYE_FRONT, Math.max(0, Math.round(openness(CLOSE_KEYS, performance.now() - shutAt) * (EYE_FRONT + .6) - .6)));
      else frames[i] = frame < EYE_FRONT ? frame + 1 : stepGaze(frame, gazeOf(i));
    });
    if (frames.join() !== before || (turnedAt && performance.now() - turnedAt < TURN + 2 * TICK)) draw();
  }
  const follow = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY }; };
  window.addEventListener('pointermove', follow);
  void Promise.all([recolorSheet(eyeUrl, '#8a8a8a', '#0c0c0c'), recolorSheet(eyeUrl, DREAM_GREEN)]).then((loaded) => { [gray, green] = loaded; draw(); }).catch(() => { /* 눈이 없어도 돌아갈 수 있다 */ });

  return {
    el,
    look(onReady) {
      timer = window.setInterval(tick, TICK);
      entrance.el.remove();
      const next = () => {
        opened++;
        if (opened < spots.length) later(next, delays[opened - 1]);
        else later(onReady, STARE);
      };
      later(next, BLANK);
    },
    face(onDone) {
      facing = true;
      turnedAt = performance.now();
      later(onDone, FACE);
    },
    shut() { shutAt = performance.now(); },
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
