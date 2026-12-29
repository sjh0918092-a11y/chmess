import { ui } from '../content/ko/ui';
import { Calculator, type CalculatorOperator } from '../core/calculator';
import { h } from './dom';
import { backspaceIcon } from './sprite';

/** 게임 규칙과 진행 저장에 의존하지 않는 상시 표시용 계산기. */
export function createCalculator(): HTMLElement {
  const model = new Calculator();
  const expression = h('p', { class: 'calculator-expression', 'aria-hidden': true });
  const display = h('output', { class: 'calculator-display', 'aria-label': ui.calculatorDisplay, 'aria-live': 'polite' });
  const refresh = () => {
    expression.textContent = model.expression;
    display.textContent = model.hasError ? ui.calculatorError : model.display;
    display.classList.toggle('error', model.hasError);
  };
  const key = (label: string, action: () => void, content: string | Element, extra = '') => h('button', {
    class: `btn take${extra ? ' ' + extra : ''}`, type: 'button', 'aria-label': label,
    onclick: () => { action(); refresh(); },
  }, content);
  const operator = (value: CalculatorOperator, label: string, symbol: string) =>
    key(label, () => model.operator(value), symbol, 'calculator-sign');
  const keys = h('div', { class: 'calculator-keys' },
    key(ui.calculatorClear, () => model.clear(), 'C', 'calculator-clear'),
    key(ui.takeBackspace, () => model.backspace(), backspaceIcon(), 'calculator-backspace'),
    operator('/', ui.calculatorDivide, '÷'),
    ...['7', '8', '9'].map((digit) => key(digit, () => model.digit(digit), digit)),
    operator('*', ui.calculatorMultiply, '×'),
    ...['4', '5', '6'].map((digit) => key(digit, () => model.digit(digit), digit)),
    operator('-', ui.calculatorSubtract, '−'),
    ...['1', '2', '3'].map((digit) => key(digit, () => model.digit(digit), digit)),
    operator('+', ui.calculatorAdd, '+'),
    key('0', () => model.digit('0'), '0', 'calculator-zero'),
    key(ui.calculatorEquals, () => model.equals(), '=', 'calculator-sign'),
  );
  const el = h('section', { class: 'calculator', 'aria-label': ui.calculator },
    h('div', { class: 'calculator-readout' },
      h('div', { class: 'calculator-head' }, h('h2', { class: 'panel-title' }, ui.calculator), expression),
      display),
    keys);
  // 계산기 안에서 누른 방향키 등이 게임 기보를 움직이지 않게 한다.
  el.addEventListener('keydown', (event) => event.stopPropagation());
  refresh();
  return el;
}
