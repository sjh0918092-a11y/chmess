// 돌 가져가기 화면: 남은 돌을 늘어놓고, 가져갈 개수를 버튼으로 고른다.
import type { TakeawayState } from '../families/takeaway';
import { ui } from '../content/ko/ui';
import { h } from '../ui/dom';
import type { BoardView, ViewOptions } from './types';

export function createTakeView(n: number): BoardView {
  if (n > 60) return createLargeTakeView(n);
  const pile = h('div', { class: 'pile', style: `--per-row:${Math.min(n, 6)}` });
  const count = h('p', { class: 'pile-count' });
  const buttons = h('div', { class: 'take-buttons' });
  const el = h('div', { class: 'take-view' }, pile, count, buttons);

  return {
    el,
    update(raw, opts: ViewOptions) {
      const s = raw as TakeawayState;
      el.dataset.left = String(s.left);
      el.dataset.turn = String(s.turn);
      pile.replaceChildren();
      // 빈 자리는 남겨 돌이 줄어도 판 높이를 유지한다.
      for (let i = 0; i < n; i++)
        pile.append(h('span', { class: 'pile-slot', 'aria-hidden': true },
          i < s.left ? h('span', { class: 'stone black' }) : null));
      count.textContent = `남은 돌 ${s.left}개`;
      const hl = new Set((opts.highlight ?? []) as number[]);
      buttons.replaceChildren();
      for (let k = 1; k <= s.p.maxTake; k++) {
        const b = h('button', {
          class: `btn take${hl.has(k) ? ' key' : ''}`, type: 'button',
          disabled: !opts.interactive || k > s.left,
        }, `${k}개`);
        b.addEventListener('click', () => opts.onMove?.(k));
        buttons.append(b);
      }
      buttons.hidden = !opts.interactive && hl.size === 0;
    },
  };
}

function createLargeTakeView(n: number): BoardView {
  const slots = 30;
  const pile = h('div', { class: 'pile large-pile', style: '--per-row:6', 'aria-hidden': true });
  const stones = Array.from({ length: slots }, () => h('span', { class: 'stone black' }));
  stones.forEach((stone) => pile.append(h('span', { class: 'pile-slot' }, stone)));
  const count = h('p', { class: 'pile-count', 'aria-live': 'polite' });
  const input = h('input', {
    type: 'number', min: 1, step: 1, value: 1, required: true,
    inputmode: 'numeric', 'aria-label': ui.takeAmount,
  });
  const range = h('span', { class: 'take-range' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, ui.takeAction);
  const form = h('form', { class: 'take-amount' },
    h('label', {}, h('span', {}, ui.takeAmount), input, range), submit);
  const el = h('div', { class: 'take-view large-take-view' }, pile, count, form);
  let options: ViewOptions = { interactive: false };
  let max = 0;
  const valid = () => Number.isInteger(input.valueAsNumber) && input.valueAsNumber >= 1 && input.valueAsNumber <= max;
  input.addEventListener('input', () => { submit.disabled = !options.interactive || !valid(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (options.interactive && valid()) options.onMove?.(input.valueAsNumber);
  });
  return {
    el,
    update(raw, opts) {
      const s = raw as TakeawayState;
      options = opts;
      max = Math.min(s.left, s.p.maxTake);
      el.dataset.left = String(s.left);
      el.dataset.turn = String(s.turn);
      count.textContent = `남은 돌 ${s.left.toLocaleString('ko-KR')}개`;
      const visible = Math.ceil(s.left / n * slots);
      stones.forEach((stone, i) => { stone.style.visibility = i < visible ? '' : 'hidden'; });
      input.max = String(max);
      if (Number.isFinite(input.valueAsNumber) && input.valueAsNumber > max && max > 0) input.value = String(max);
      input.disabled = !opts.interactive || max === 0;
      submit.disabled = input.disabled || !valid();
      range.textContent = max > 0 ? ui.takeRange(max) : '—';
    },
  };
}
