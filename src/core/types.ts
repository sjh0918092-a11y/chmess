// 모든 게임 계열이 따르는 공통 인터페이스.
// 새 계열을 추가할 때는 이 인터페이스만 구현하면 솔버, AI, 연구 모드가 그대로 동작한다.

export type Player = 0 | 1; // 0 = 선공, 1 = 후공

/** 게임 결과. 절대 관점: 누가 이겼는가. */
export type Outcome = { winner: Player } | { draw: true };

/** 이론적 정답 (양쪽 최선일 때). */
export type Verdict = 'FIRST' | 'SECOND' | 'DRAW';

/** 착수 효과: 화면 연출용 (어디에 놓였고 무엇이 잡혔는가). */
export interface MoveEffect {
  placed?: number[];
  captured?: number[];
  line?: number[]; // 완성된 줄
  /** 격자가 아닌 계열의 행동 이름 (예: 'take', 'throw') */
  action?: string;
  /** 그 수를 둔 쪽 */
  by?: Player;
}

export interface GameFamily<S = unknown, M = unknown, P = unknown> {
  id: string;
  /** 파라미터로 시작 국면을 만든다. */
  init(params: P): S;
  /** 국면을 유일하게 식별하는 문자열 (같은 국면 = 같은 키). */
  key(s: S): string;
  toMove(s: S): Player;
  moves(s: S): M[];
  /** 수를 다 열거할 수 없는 계열(직접 그리는 선 등)에서 이 수가 규칙에 맞는지. 없으면 moves()에 있는지로 본다. */
  isLegal?(s: S, m: M): boolean;
  play(s: S, m: M): S;
  /** 봇이 고른 수의 표현을 다듬는다. 합법성과 이론적 승패를 유지해야 한다. */
  refineBotMove?(s: S, m: M): M;
  /** 종료 국면이면 결과, 아니면 null. 둘 곳이 없는 경우도 여기서 판정한다. */
  outcome(s: S): Outcome | null;
  /** 착수 연출 정보 (선택). */
  effect?(before: S, m: M, after: S): MoveEffect;
  /** 기보에 적는 수. 명조로 적으므로 한글 없이 영문과 숫자로 짧게 쓴다. */
  label(s: S, m: M): string;
  /** 같은 국면이 N번 나오면 무승부 (반복 가능한 계열만). */
  repetitionLimit?: number;
}

export type AnyFamily = GameFamily<any, any, any>;
