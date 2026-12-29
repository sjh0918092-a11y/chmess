// 판 밑에 볼트로 박은 차례 표시판. 테두리 안의 두 원통은 상단 숫자창과 같은 방식으로 그린다.
import { h } from '../dom';
import { ROLL_MS, rollAt } from './counter';
import { DRUM_FONTS, drumMark, paintDrum } from './drum';
import { dotGrid } from './grid';
import { createKeys } from './keys';
import { INK, createPainter, type Materials } from './paint';
import { materials, show } from './side';

/** 둘 다 바뀌면 왼쪽이 먼저 출발한다(ms). */
const STAGGER_MS = 90;
export type SignWords = readonly [subject: string, action: string];
interface Roll { from: string; to: string; at: number }

export interface Sign { nodes: HTMLElement[]; plate: HTMLElement; show(next: HTMLElement | null, words?: SignWords): void; dispose(): void }

export function createSign(): Sign {
  const window_ = h('div', { class: 'sign-window' }), plate = h('div', { class: 'sign' }, window_), keys = createKeys([], [plate], true);
  const canvas = h('canvas', { class: 'sign-drums', 'aria-hidden': 'true' }), caption = h('span', { class: 'sign-caption' });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let m: Materials | null = null, frame = 0, disposed = false, shown: SignWords | null = null;
  const rolls: [Roll | null, Roll | null] = [null, null], marks = new Map<string, Uint8Array>();

  function paint(now: number) {
    frame = 0;
    if (disposed || !m || !shown || !window_.isConnected || !window_.getClientRects().length) return;
    const grid = dotGrid(), b = grid.box(window_), width = b.x1 - b.x0, high = b.y1 - b.y0;
    if (width < 3 || high < 1) return;
    const gap = 1, w = Math.floor((width - gap) / 2), p = createPainter(width, high, b.x0, b.y0, grid.screen, m);
    for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) p.set(x, y, INK);
    const mark = (text: string, wide: number) => {
      const key = `${wide},${high},${text}`;
      let glyph = marks.get(key);
      if (!glyph) { glyph = drumMark(text, wide, high); marks.set(key, glyph); }
      return glyph;
    };
    let rolling = false;
    shown.forEach((text, i) => {
      const x0 = i === 0 ? b.x0 : b.x0 + w + gap, x1 = i === 0 ? b.x0 + w : b.x1;
      let roll = rolls[i];
      if (roll && (reduce.matches || now - roll.at >= ROLL_MS)) roll = rolls[i] = null;
      if (roll) rolling = true;
      // 어떤 글자 사이든 이웃한 두 칸만 쓴다. 다른 글자를 거쳐 돌지 않는다.
      const value = roll ? rollAt(0, 1, now - roll.at) : 0;
      paintDrum(p, { x0, y0: b.y0, x1, y1: b.y1 }, value, (n) => mark(roll ? n === 0 ? roll.from : roll.to : text, x1 - x0));
    });
    show(canvas, p);
    const rect = window_.getBoundingClientRect();
    Object.assign(canvas.style, { width: `${width * grid.dot}px`, height: `${high * grid.dot}px`, left: `${grid.left + b.x0 * grid.dot - rect.left}px`, top: `${grid.top + b.y0 * grid.dot - rect.top}px` });
    if (rolling) ask();
  }
  const ask = () => { if (!frame && !disposed) frame = requestAnimationFrame(paint); };
  const sizes = new ResizeObserver(ask);
  sizes.observe(window_);
  window.addEventListener('resize', ask); reduce.addEventListener('change', ask);
  void Promise.all([materials(), ...Object.values(DRUM_FONTS).map((font) => document.fonts.load(font, '차'))]).then(([ready]) => { m = ready; ask(); });
  return {
    nodes: [keys.el, plate], plate,
    show(next, words) {
      // 선후공을 고르는 동안에도 두 원통과 창 크기는 그대로 두고 글자만 비운다.
      if (!next) { next = h('span'); words = ['', '']; }
      if (!words) {
        shown = null; rolls.fill(null);
        window_.classList.remove('drums');
        window_.replaceChildren(...(next ? [next] : []));
        return;
      }
      const before = shown, now = performance.now(), both = !!before && before.every((text, i) => text !== words[i]);
      words.forEach((text, i) => {
        if (text === before?.[i]) return;
        rolls[i] = before && !reduce.matches ? { from: before[i], to: text, at: now + (both && i === 1 ? STAGGER_MS : 0) } : null;
      });
      shown = words;
      // 화면 읽기와 도전 중 결과 표시에는 기존 상태 요소를 그대로 쓴다.
      next.textContent = words.join(' ');
      caption.replaceChildren(next);
      window_.classList.add('drums');
      if (canvas.parentElement !== window_) window_.replaceChildren(canvas, caption);
      ask();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); sizes.disconnect(); keys.dispose();
      window.removeEventListener('resize', ask); reduce.removeEventListener('change', ask);
    },
  };
}
