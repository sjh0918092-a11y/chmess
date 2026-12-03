// 돌 가져가기 화면: 남은 돌을 늘어놓고, 가져갈 개수를 버튼으로 고른다.
import type { TakeawayState } from '../families/takeaway';
import { ui } from '../content/ko/ui';
import { backspaceIcon, h } from '../ui/dom';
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
  const pile = h('div', { class: 'pile large-pile', 'aria-hidden': true });
  const stones = Array.from({ length: slots }, () => h('span', { class: 'stone black' }));
  stones.forEach((stone) => pile.append(h('span', { class: 'pile-slot' }, stone)));
  const count = h('p', { class: 'pile-count', 'aria-live': 'polite' });
  const input = h('input', {
    id: 'take-amount-input',
    type: 'text', readonly: true, inputmode: 'none', autocomplete: 'off',
    'aria-label': ui.takeAmount,
  });
  const submit = h('button', { class: 'btn take', type: 'submit' }, ui.takeAction);
  const keypad = h('div', { class: 'take-keypad', role: 'group', 'aria-label': ui.takeKeypad });
  const digits = '1234567890'.split('').map((digit) => h('button', {
    class: 'btn take', type: 'button',
    onclick: () => {
      if (!options.interactive || input.value.length >= String(n).length) return;
      input.value = (input.value + digit).replace(/^0+(?=\d)/, '');
      refreshControls();
    },
  }, digit));
  const backspace = h('button', {
    class: 'btn take take-backspace', type: 'button', 'aria-label': ui.takeBackspace,
    onclick: () => {
      if (!options.interactive) return;
      input.value = input.value.slice(0, -1);
      refreshControls();
    },
  }, backspaceIcon());
  keypad.append(...digits, backspace);
  const form = h('form', { class: 'take-amount', novalidate: true },
    h('label', { for: 'take-amount-input' }, ui.takeAmount), input, submit, keypad);
  const el = h('div', { class: 'take-view large-take-view' }, pile, count, form);
  let options: ViewOptions = { interactive: false };
  let max = 0;
  let previousState = '';
  const valid = () => /^\d+$/.test(input.value) && Number(input.value) >= 1 && Number(input.value) <= max;
  function refreshControls() {
    const enabled = options.interactive && max > 0;
    input.disabled = !enabled;
    submit.disabled = !enabled || !valid();
    digits.forEach((button) => { button.disabled = !enabled || input.value.length >= String(n).length; });
    backspace.disabled = !enabled || input.value.length === 0;
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!options.interactive || !valid()) return;
    const amount = Number(input.value);
    input.value = '';
    refreshControls();
    options.onMove?.(amount);
  });
  return {
    el,
    update(raw, opts) {
      const s = raw as TakeawayState;
      options = opts;
      max = Math.min(s.left, s.p.maxTake);
      const state = `${s.turn}:${s.left}`;
      if (state !== previousState || !opts.interactive) input.value = '';
      previousState = state;
      el.dataset.left = String(s.left);
      el.dataset.turn = String(s.turn);
      count.textContent = `남은 돌 ${s.left.toLocaleString('ko-KR')}개`;
      const visible = Math.ceil(s.left / n * slots);
      stones.forEach((stone, i) => { stone.style.visibility = i < visible ? '' : 'hidden'; });
      refreshControls();
    },
  };
}
