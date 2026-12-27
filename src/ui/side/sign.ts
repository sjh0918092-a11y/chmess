// 판 밑에 볼트로 박은 차례 표시판. 쇠판에 난 창 안에서 글이 적힌 바퀴가 돈다.
import { h } from '../dom';
import { createKeys } from './keys';

/** 바퀴가 한 칸 넘어가는 시간(ms) */
const ROLL_MS = 200;

export interface Sign { nodes: HTMLElement[]; plate: HTMLElement; show(next: HTMLElement | null): void; dispose(): void }

export function createSign(): Sign {
  const window_ = h('div', { class: 'sign-window' }), plate = h('div', { class: 'sign' }, window_), keys = createKeys([], [plate], true);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let shown: HTMLElement | null = null;
  return {
    nodes: [keys.el, plate], plate,
    show(next) {
      const before = shown, same = before?.textContent === next?.textContent && before?.className === next?.className;
      if (same && !next?.childElementCount) return; // 버튼이 든 것은 글이 같아도 새것으로 바꾼다
      shown = next;
      window_.replaceChildren(...(next ? [next] : []));
      if (!before || !next || reduce.matches) return;
      // 앞의 글은 위로 넘어가고 새 글이 밑에서 올라온다
      before.classList.add('gone'); before.setAttribute('aria-hidden', 'true');
      window_.append(before);
      const timing = { duration: ROLL_MS, easing: 'steps(5, end)' };
      next.animate([{ transform: 'translateY(150%)' }, { transform: 'none' }], timing);
      before.animate([{ transform: 'none' }, { transform: 'translateY(-150%)' }], timing).onfinish = () => { if (before !== shown) before.remove(); };
    },
    dispose: keys.dispose,
  };
}
