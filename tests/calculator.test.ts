import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Calculator, type CalculatorOperator } from '../src/core/calculator';
import { levels } from '../src/levels/levels';

function enter(calculator: Calculator, value: string) {
  for (const digit of value) calculator.digit(digit);
}

test('계산기는 네 가지 연산과 음수·소수 결과를 처리한다', () => {
  for (const [left, operator, right, expected] of [
    ['17', '+', '8', '25'], ['8', '-', '17', '-9'],
    ['12', '*', '13', '156'], ['7', '/', '2', '3.5'],
  ] as [string, CalculatorOperator, string, string][]) {
    const calculator = new Calculator();
    enter(calculator, left);
    calculator.operator(operator);
    enter(calculator, right);
    calculator.equals();
    assert.equal(calculator.display, expected);
  }
});

test('연속 연산과 연산자 변경을 지원한다', () => {
  const calculator = new Calculator();
  enter(calculator, '2');
  calculator.operator('+');
  calculator.operator('-');
  enter(calculator, '3');
  calculator.operator('*');
  enter(calculator, '4');
  calculator.equals();
  assert.equal(calculator.display, '-4');
});

test('결과에서 계산을 이어 가거나 새 숫자로 다시 시작할 수 있다', () => {
  const calculator = new Calculator();
  enter(calculator, '7');
  calculator.operator('/');
  enter(calculator, '2');
  calculator.equals();
  calculator.operator('*');
  enter(calculator, '2');
  calculator.equals();
  assert.equal(calculator.display, '7');
  enter(calculator, '42');
  assert.equal(calculator.display, '42');
  assert.equal(calculator.expression, '');
});

test('등호를 다시 누르면 마지막 연산을 반복한다', () => {
  const calculator = new Calculator();
  enter(calculator, '5');
  calculator.operator('+');
  enter(calculator, '2');
  calculator.equals();
  calculator.equals();
  assert.equal(calculator.display, '9');
  calculator.equals();
  assert.equal(calculator.display, '11');
});

test('0으로 나누기는 오류로 표시하고 초기화나 새 입력으로 복구한다', () => {
  const calculator = new Calculator();
  enter(calculator, '8');
  calculator.operator('/');
  enter(calculator, '0');
  calculator.equals();
  assert.equal(calculator.hasError, true);
  enter(calculator, '6');
  assert.equal(calculator.hasError, false);
  assert.equal(calculator.display, '6');
  calculator.clear();
  assert.equal(calculator.display, '0');
  assert.equal(calculator.expression, '');
  calculator.equals();
  assert.equal(calculator.display, '0');
});

test('한 자리 삭제·앞자리 0·정수 입력 제한을 처리한다', () => {
  const calculator = new Calculator();
  enter(calculator, '00123');
  calculator.backspace();
  assert.equal(calculator.display, '12');
  calculator.backspace();
  calculator.backspace();
  calculator.backspace();
  assert.equal(calculator.display, '0');
  calculator.digit('.');
  assert.equal(calculator.display, '0');
  enter(calculator, '123456789012345');
  assert.equal(calculator.display, '123456789012');
});

test('표시 반올림이 다음 계산의 내부 값을 잘라 내지 않는다', () => {
  const calculator = new Calculator();
  enter(calculator, '1');
  calculator.operator('/');
  enter(calculator, '3');
  calculator.equals();
  assert.match(calculator.display, /^0\.333/);
  calculator.operator('*');
  enter(calculator, '3');
  calculator.equals();
  assert.equal(calculator.display, '1');
});

test('각 계산기의 상태는 독립적이며 레벨 설정으로 선택한다', () => {
  const first = new Calculator();
  const second = new Calculator();
  enter(first, '42');
  assert.equal(second.display, '0');
  assert.deepEqual(levels.filter((level) => level.calculator).map((level) => level.id), ['take-30000']);
});
