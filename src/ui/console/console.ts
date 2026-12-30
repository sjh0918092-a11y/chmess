// 메뉴와 도전에서 화면으로 굴러 들어오는 쇠 콘솔. 톱니 막대 두 줄이 먼저 들어와 걸리고, 버튼 달린 판이 그 막대를 타고 온다.
// 버튼은 투명한 보통의 요소이고, 그 자리를 재서 쇠와 글자를 그린다. 뒤의 화면은 그대로 둔다.
import { RADIUS, WHEEL_STEP, wheelTurn } from '../contents/layout';
import { PAD, link, wheel, type Sprite } from '../contents/drawing';
import { h } from '../dom';
import { sfx } from '../sfx';
import type { Sprite as Icon } from '../sprite';
import { dotGrid, type Grid } from '../side/grid';
import { bezelFace, type Box, type Painter } from '../side/paint';
import { loadWords, mark, materials, show } from '../side/side';
import { FLANK, LETTERS, TAG_RISE, castShadow, lay, layPart, paintBody, paintKey, paintTag, rails, type Key, type Layer, type Look } from './parts';

/** 막대가 들어오는 시간, 콘솔이 뒤따라 떠나는 때, 다 나가는 시간(초) */
const RAIL_TIME = .2, FOLLOW = .13, LEAVE = .3;
/** 콘솔을 자리로 당기는 용수철. 조금 지나쳤다가 이에 걸리듯 돌아온다 */
const PULL = 17, DAMP = .72;
const SPRING_RATE = PULL * Math.sqrt(1 - DAMP * DAMP);
/** 처음 지나친 지점에서 멈춰 살짝 돌아오기 시작하는 때. 두 번째 타격도 여기에 맞춘다. */
const CATCH_TIME = FOLLOW + Math.PI / SPRING_RATE;
/** 화면 끝에서 떨어진 거리(점) */
const EDGE = 6;
/** 1단위가 이만큼의 점도 안 되는 화면에서는 작은 콘솔을 쓴다 */
const COMPACT = 42;
/** 메뉴를 열었을 때 뒤가 어두워지는 정도 */
export const MENU_DIM = .4;

export interface Console {
  el: HTMLElement;
  readonly isOpen: boolean;
  open(): void;
  /** 바로 못 누르게 하고 내보낸다. 다 나가면 done을 부른다 */
  close(done?: () => void): void;
  dispose(): void;
}
export interface ConsoleOptions {
  from: 'top' | 'bottom'; label: string;
  /** 버튼을 담은 요소. 크기와 버튼 자리는 스타일이 정한다(길이의 단위는 --dot). 둥근 버튼에는 knob을 붙인다. tag가 있으면 콘솔 위로 튀어나온 판에 그 글을 적는다 */
  keys: HTMLElement;
  /** 뒤를 어둡게 한다(0~1) */
  dim?: number;
  /** tag의 글 앞에 찍는 아이콘 */
  icon?: Icon;
  /** 바깥을 누르거나 Esc를 눌렀을 때 */
  onCancel(): void;
}

interface Scene { grid: Grid; body: Box; rail: Layer; shadow: Layer; face: Painter & { left: number; top: number }; /** 버튼을 놓기 전의 그림 */ bare: { dots: Uint8Array; tones: Uint8Array }; links: Sprite[]; wheels: number[]; out: Layer; looks: string[]; far: number; railFar: number }

export function createConsole({ from, label, keys, dim = 0, icon, onCancel }: ConsoleOptions): Console {
  const canvas = h('canvas', { class: 'console-canvas', width: 1, height: 1, 'aria-hidden': 'true' });
  const shade = h('div', { class: 'console-dim' });
  const el = h('div', { class: `console from-${from}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: '-1', hidden: true }, shade, canvas, keys);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'), sign = from === 'top' ? -1 : 1;
  keys.classList.add('console-keys');
  let scene: Scene | null = null, state: 'shut' | 'opening' | 'open' | 'leaving' = 'shut', disposed = false, request = 0, dirty = false;
  /** 막대와 콘솔이 제자리에서 밀려 있는 거리(점) */
  let rail = 0, slide = 0, speed = 0, began = 0, start = { rail: 0, slide: 0 };
  /** 방금 키보드로 골랐으면 초점이 있는 버튼에, 아니면 마우스 밑의 버튼에 불이 켜진다. 둘 다 아니면 모두 꺼져 있다 */
  let byKey = false;
  /** 연 때. 두 번 누른 것이 바깥을 누른 것으로 세어져 바로 닫히지 않게 한다 */
  let opened = 0;
  let openingSound = false;
  let openingClock: (() => number) | null = null, openingPending = false, openingRun = 0;
  let paintLead = 0, openingTime = 0;
  let pressed: Element | null = null, after: (() => void) | null = null, back: HTMLElement | null = null;

  const buttons = () => [...keys.querySelectorAll('button')].filter((b) => b.getClientRects().length).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);

  /** 자리를 재고 부품을 만든다 */
  async function build() {
    const [m] = await Promise.all([materials(), loadWords(), ...Object.values(LETTERS).map((font) => document.fonts.load(font, '가0'))]);
    if (disposed || state === 'shut') return;
    const grid = dotGrid(), place = (y: number) => { keys.style.transform = `translateY(${y}px)`; };
    el.style.setProperty('--dot', `${grid.dot}px`); el.classList.toggle('compact', grid.screen.unit < COMPACT);
    place(0); keys.style.left = keys.style.top = '0px';
    const size = keys.getBoundingClientRect(), w = Math.round(size.width / grid.dot), tall = Math.round(size.height / grid.dot);
    const x0 = Math.round((grid.width - w) / 2), y0 = from === 'top' ? Math.max(EDGE, Math.round((grid.height - tall) / 2) - 2) : grid.height - EDGE - tall, body: Box = { x0, y0, x1: x0 + w, y1: y0 + tall };
    keys.style.left = `${grid.left + x0 * grid.dot}px`; keys.style.top = `${grid.top + y0 * grid.dot}px`;
    const pair = tall > 170, wheels = pair ? [Math.round((tall - WHEEL_STEP) / 2), Math.round((tall + WHEEL_STEP) / 2)] : [Math.round(tall / 2)];
    const rack = rails(body, from, grid.height), width = w + FLANK * 2;
    const face = paintBody(body, grid.screen, m), tag = keys.querySelector<HTMLElement>('.tag'), rise = tag ? TAG_RISE : 0;
    const plate = tag ? paintTag(face, body, tag.textContent ?? '', icon) : null;
    scene = {
      grid, body, rail: rack, shadow: castShadow(body, plate), face, bare: { dots: face.dots.slice(), tones: face.tones.slice() }, wheels, links: pair ? [link(WHEEL_STEP - 2 * RADIUS + 34, 40)] : [], looks: [],
      out: { width, height: grid.height, left: x0 - FLANK, top: 0, dots: new Uint8Array(width * grid.height), tones: new Uint8Array(width * grid.height) },
      far: sign * (from === 'top' ? body.y1 + 50 : grid.height - body.y0 + rise + 40), railFar: sign * (from === 'top' ? rack.top + rack.height + 8 : grid.height - rack.top + 8),
    };
    Object.assign(canvas.style, { width: `${width * grid.dot}px`, height: `${grid.height * grid.dot}px`, left: `${grid.left + (x0 - FLANK) * grid.dot}px`, top: `${grid.top}px` });
    if (state === 'opening' && !began) { rail = scene.railFar; slide = scene.far; start = { rail, slide }; }
    dirty = true; schedule();
  }

  /** 버튼과 그 그림자를 지운다. 그림자는 겹쳐 그리면 자꾸 짙어진다 */
  function wipe({ face, bare }: Scene, b: Box) {
    for (let y = Math.max(0, b.y0 - 4 - face.top); y < Math.min(face.height, b.y1 + 6 - face.top); y++) {
      const from = y * face.width + Math.max(0, b.x0 - 8 - face.left), to = y * face.width + Math.min(face.width, b.x1 + 5 - face.left);
      face.dots.set(bare.dots.subarray(from, to), from); face.tones.set(bare.tones.subarray(from, to), from);
    }
  }
  /** 달라진 버튼만 다시 그린다 */
  function paintKeys(s: Scene): boolean {
    const list = buttons(), chosen = (byKey ? list.find((b) => b === document.activeElement) : list.find((b) => b.matches(':hover'))), at = keys.getBoundingClientRect(), { dot } = s.grid;
    let changed = false;
    list.forEach((b, i) => {
      const r = b.getBoundingClientRect(), x0 = s.body.x0 + Math.round((r.left - at.left) / dot), y0 = s.body.y0 + Math.round((r.top - at.top) / dot);
      const look: Look = b.disabled ? 'off' : b === pressed ? 'press' : b === chosen ? 'hot' : 'on';
      const key: Key = { box: { x0, y0, x1: x0 + Math.round(r.width / dot), y1: y0 + Math.round(r.height / dot) }, round: b.classList.contains('knob'), words: b.textContent ?? '', look }, id = JSON.stringify(key);
      if (s.looks[i] === id) return;
      s.looks[i] = id; changed = true;
      wipe(s, key.box);
      paintKey(s.face, key, i, key.round ? mark(key.words, Math.round(bezelFace(key.box.y1 - key.box.y0).radius * 1.32)) : undefined);
    });
    return changed;
  }

  function draw(s: Scene) {
    const { out, body, wheels, rail: rack } = s, dy = Math.round(slide), ry = Math.round(rail), center = (w: number) => body.y0 + w + dy;
    out.dots.fill(0); out.tones!.fill(0);
    lay(out, s.shadow, dy); lay(out, rack, ry); lay(out, s.face, dy);
    s.links.forEach((bar) => { for (const x of [body.x0, body.x1]) layPart(out, bar, x - 11, Math.round((center(wheels[0]) + center(wheels[1]) - bar.height) / 2) + PAD, rack, ry); });
    // 막대도 움직이므로, 톱니는 막대에 대해 간 만큼 돈다
    for (const w of wheels) { const y = center(w); layPart(out, wheel(wheelTurn('left', y - ry)), body.x0 - 50, y - 50, rack, ry); layPart(out, wheel(wheelTurn('right', y - ry)), body.x1 - 50, y - 50, rack, ry); }
    show(canvas, out);
    keys.style.transform = `translateY(${dy * s.grid.dot}px)`;
    shade.style.opacity = String(dim * Math.min(1, Math.max(0, 1 - slide / s.far)));
  }

  function frame(now: number) {
    request = 0;
    const s = scene;
    if (disposed || !s || state === 'shut') return;
    if (state === 'opening') {
      if (openingSound) {
        openingSound = false; openingPending = true;
        const run = openingRun;
        sfx.play('popup', 'open', {
          strikeAt: CATCH_TIME,
          active: () => !disposed && state === 'opening' && run === openingRun,
          onStart(clock) {
            if (disposed || state !== 'opening' || run !== openingRun) return;
            const wallStart = performance.now();
            openingClock = clock ?? (() => (performance.now() - wallStart) / 1000);
            openingPending = false; schedule();
          },
        });
      }
      if (openingPending) { schedule(); return; }
      if (!began) { began = now; el.classList.add('in'); }
      const t = openingTime = Math.max(openingTime, (openingClock?.() ?? (now - began) / 1000) + paintLead), k = Math.min(1, t / RAIL_TIME), knock = Math.sin(Math.min(1, Math.max(0, (t - RAIL_TIME) / .12)) * Math.PI) * 5;
      rail = start.rail * (1 - k) ** 2.2 + (start.rail ? sign * knock : 0);
      // 같은 용수철의 해를 절대 시간으로 구해, 느린 프레임에서도 반동이 소리보다 늦어지지 않게 한다.
      const spring = Math.max(0, t - FOLLOW), decay = Math.exp(-DAMP * PULL * spring), angle = SPRING_RATE * spring;
      slide = start.slide * decay * (Math.cos(angle) + DAMP * PULL / SPRING_RATE * Math.sin(angle));
      speed = -start.slide * decay * PULL * PULL / SPRING_RATE * Math.sin(angle);
      if (reduce.matches || (t > RAIL_TIME + .13 && Math.abs(slide) < .4 && Math.abs(speed) < 8)) { rail = slide = speed = 0; state = 'open'; }
      dirty = true;
    } else if (state === 'leaving') {
      // 닫기를 누른 때(began)가 이 장면의 시작(now)보다 조금 늦을 수 있다. 음수가 되면 거듭제곱이 NaN이라 콘솔이 한 장면 사라진다
      const k = reduce.matches ? 1 : Math.min(1, Math.max(0, (now - began) / 1000 / LEAVE));
      slide = start.slide + (s.far - start.slide) * k ** 1.7;
      rail = start.rail + (s.railFar - start.rail) * Math.max(0, (k - .45) / .55) ** 1.7;
      dirty = true;
      if (k === 1) { shut(); return; }
    }
    const painting = performance.now();
    if (paintKeys(s) || dirty) {
      draw(s); dirty = false;
      // 이번에 그린 화면이 나갈 때의 재생 위치를 다음 프레임에서 예측한다.
      if (state === 'opening') paintLead = (paintLead + (performance.now() - painting) / 1000) / 2;
    }
    if (state !== 'open') schedule();
  }
  function schedule() { if (!request && !disposed) request = requestAnimationFrame(frame); }

  function shut() {
    state = 'shut'; el.hidden = true; el.classList.remove('in'); scene = null; began = 0; pressed = null; openingSound = false; openingClock = null; openingPending = false; openingRun++;
    const done = after; after = null;
    done?.();
  }

  const press = (e: Event) => { pressed = e.target instanceof Element ? e.target.closest('button') : null; schedule(); };
  const release = () => { if (pressed) { pressed = null; schedule(); } };
  const resize = () => { if (state !== 'shut') { if (state !== 'leaving') { rail = slide = speed = 0; state = 'open'; began = 0; } void build(); } };
  const words = new MutationObserver(schedule);
  words.observe(keys, { subtree: true, childList: true, characterData: true });
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) keys.addEventListener(type, schedule);
  keys.addEventListener('pointerdown', press);
  el.addEventListener('pointermove', () => { if (byKey) { byKey = false; el.focus({ preventScroll: true }); schedule(); } });
  el.addEventListener('click', (e) => { if ((e.target === el || e.target === shade) && performance.now() - opened > 400) onCancel(); });
  el.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Tab: e.shiftKey ? -1 : 1 }[e.key];
    if (!step) return;
    const list = buttons().filter((b) => !b.disabled), at = list.indexOf(document.activeElement as HTMLButtonElement);
    e.preventDefault(); byKey = true;
    list[at < 0 ? (step > 0 ? 0 : list.length - 1) : (at + step + list.length) % list.length]?.focus({ preventScroll: true });
  });
  window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('resize', resize);

  return {
    el,
    get isOpen() { return state === 'opening' || state === 'open'; },
    open() {
      if (state === 'opening' || state === 'open') return;
      after = null; back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const again = state === 'leaving';
      openingSound = true;
      openingClock = null; openingPending = false; openingRun++; paintLead = openingTime = 0;
      state = 'opening'; el.hidden = false; el.inert = false; speed = 0; byKey = false; opened = performance.now();
      if (again && scene) { start = { rail, slide }; began = performance.now(); schedule(); } else { began = 0; void build(); }
      el.focus({ preventScroll: true }); // 불이 꺼진 버튼이 Enter에 눌리지 않게, 방향키로 고르기 전에는 버튼에 초점을 두지 않는다
    },
    close(done) {
      if (state === 'shut') { done?.(); return; }
      after = done ?? null;
      if (state === 'leaving') return;
      el.inert = true; back?.focus({ preventScroll: true });
      if (!scene) { shut(); return; }
      openingSound = false;
      openingRun++; openingClock = null; openingPending = false;
      sfx.play('popup', 'close');
      state = 'leaving'; start = { rail, slide }; began = performance.now(); schedule();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(request); words.disconnect();
      window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); window.removeEventListener('resize', resize);
    },
  };
}
