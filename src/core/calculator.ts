export type CalculatorOperator = '+' | '-' | '*' | '/';

const symbols: Record<CalculatorOperator, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const format = (value: number): string => Number(value.toPrecision(12)).toString();

/** 정수 입력을 받는 일반 사칙연산 계산기. 나눗셈 결과에는 소수를 허용한다. */
export class Calculator {
  display = '0';
  expression = '';
  hasError = false;
  private value = 0;
  private stored: number | null = null;
  private pending: CalculatorOperator | null = null;
  private replace = true;
  private repeat: { operator: CalculatorOperator; operand: number } | null = null;

  clear(): void {
    this.display = '0';
    this.expression = '';
    this.hasError = false;
    this.value = 0;
    this.stored = null;
    this.pending = null;
    this.replace = true;
    this.repeat = null;
  }

  digit(digit: string): void {
    if (!/^\d$/.test(digit)) return;
    if (this.hasError) this.clear();
    if (this.replace) {
      this.display = digit;
      this.replace = false;
    } else {
      if (this.display.length >= 12) return;
      this.display = this.display === '0' ? digit : this.display + digit;
    }
    this.value = Number(this.display);
    this.repeat = null;
    if (!this.pending) this.expression = '';
  }

  backspace(): void {
    if (this.hasError) { this.clear(); return; }
    if (this.replace) return;
    this.display = this.display.slice(0, -1) || '0';
    this.value = Number(this.display);
  }

  operator(operator: CalculatorOperator): void {
    if (this.hasError) return;
    if (this.pending && !this.replace && !this.calculate(this.stored!, this.pending, this.value)) return;
    this.stored = this.value;
    this.pending = operator;
    this.replace = true;
    this.repeat = null;
    this.expression = `${this.display} ${symbols[operator]}`;
  }

  equals(): void {
    if (this.hasError) return;
    const operator = this.pending ?? this.repeat?.operator;
    if (!operator) return;
    const left = this.pending ? this.stored! : this.value;
    const right = this.pending ? this.value : this.repeat!.operand;
    if (!this.calculate(left, operator, right)) return;
    this.expression = `${format(left)} ${symbols[operator]} ${format(right)} =`;
    this.repeat = { operator, operand: right };
    this.pending = null;
    this.stored = null;
    this.replace = true;
  }

  private calculate(left: number, operator: CalculatorOperator, right: number): boolean {
    const result = operator === '+' ? left + right : operator === '-' ? left - right
      : operator === '*' ? left * right : right === 0 ? NaN : left / right;
    if (!Number.isFinite(result)) {
      this.clear();
      this.hasError = true;
      return false;
    }
    this.value = result;
    this.display = format(result);
    return true;
  }
}
