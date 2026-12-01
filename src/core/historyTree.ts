// 연구 모드의 기록. 처음부터 트리로 저장해서, 나중에 분기 트리 UI와 국면 저장을 화면만 붙여 쓸 수 있게 한다.
import type { AnyFamily, MoveEffect, Outcome } from './types';

export interface HistoryNode {
  id: number;
  state: unknown;
  move: unknown | null;
  effect: MoveEffect | null;
  parent: HistoryNode | null;
  children: HistoryNode[];
  /** 다시하기가 따라갈 자식 */
  lastChild: HistoryNode | null;
}

export class HistoryTree {
  readonly root: HistoryNode;
  cursor: HistoryNode;
  private nextId = 0;

  constructor(private family: AnyFamily, start: unknown) {
    this.root = this.node(start, null, null, null);
    this.cursor = this.root;
  }

  private node(state: unknown, move: unknown, effect: MoveEffect | null, parent: HistoryNode | null): HistoryNode {
    return { id: this.nextId++, state, move, effect, parent, children: [], lastChild: null };
  }

  play(move: unknown): HistoryNode {
    const cur = this.cursor;
    const key = (m: unknown) => JSON.stringify(m);
    let child = cur.children.find((c) => key(c.move) === key(move));
    if (!child) {
      const next = this.family.play(cur.state, move);
      child = this.node(next, move, this.family.effect?.(cur.state, move, next) ?? null, cur);
      cur.children.push(child);
    }
    cur.lastChild = child;
    this.cursor = child;
    return child;
  }

  undo() { if (this.cursor.parent) this.cursor = this.cursor.parent; }
  redo() { if (this.cursor.lastChild) this.cursor = this.cursor.lastChild; }
  toStart() { this.cursor = this.root; }

  /** 시작 국면으로 돌아가면서 모든 분기와 다시하기 기록을 비운다. */
  reset() {
    this.root.children.length = 0;
    this.root.lastChild = null;
    this.cursor = this.root;
  }

  goTo(n: HistoryNode) { this.cursor = n; }

  /** 루트부터 커서까지 */
  path(node: HistoryNode = this.cursor): HistoryNode[] {
    const out: HistoryNode[] = [];
    for (let n: HistoryNode | null = node; n; n = n.parent) out.push(n);
    return out.reverse();
  }

  /** 커서 이후 다시하기로 갈 수 있는 수순 */
  future(): HistoryNode[] {
    const out: HistoryNode[] = [];
    for (let n = this.cursor.lastChild; n; n = n.lastChild) out.push(n);
    return out;
  }

  /** 반복 규칙까지 포함한 현재 결과 */
  outcome(node: HistoryNode = this.cursor): (Outcome & { repetition?: boolean }) | null {
    return outcomeWithRepetition(this.family, this.path(node).map((n) => n.state));
  }
}

/** 수순(국면 목록)의 마지막 국면 결과. 같은 국면이 repetitionLimit번 나오면 무승부. */
export function outcomeWithRepetition(family: AnyFamily, line: unknown[]): (Outcome & { repetition?: boolean }) | null {
  const last = line[line.length - 1];
  const o = family.outcome(last);
  if (o) return o;
  const limit = family.repetitionLimit;
  if (limit) {
    const k = family.key(last);
    let n = 0;
    for (const s of line) if (family.key(s) === k) n++;
    if (n >= limit) return { draw: true, repetition: true };
  }
  if (family.moves(last).length === 0) return { draw: true };
  return null;
}
