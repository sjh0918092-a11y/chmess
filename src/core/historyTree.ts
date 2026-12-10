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

  /** 같은 국면에서 갈라진 옆 분기로 옮긴다 (-1: 위, 1: 아래). 옮겼으면 true */
  sibling(dir: -1 | 1): boolean {
    const p = this.cursor.parent;
    if (!p) return false;
    const next = p.children[p.children.indexOf(this.cursor) + dir];
    if (!next) return false;
    p.lastChild = next;
    this.cursor = next;
    return true;
  }

  /** n이 속한 분기의 첫 수: 첫째 자식이 아닌 가장 가까운 조상(자신 포함). 주 수순이면 null */
  variationStart(n: HistoryNode): HistoryNode | null {
    for (let v: HistoryNode = n; v.parent; v = v.parent) if (v.parent.children[0] !== v) return v;
    return null;
  }

  /** n이 속한 분기를 바로 위 수순과 맞바꾼다 (형제 중 첫째로). 바꿨으면 true */
  promote(n: HistoryNode): boolean {
    const v = this.variationStart(n);
    if (!v) return false;
    const s = v.parent!.children;
    s.splice(s.indexOf(v), 1);
    s.unshift(v);
    return true;
  }

  /** n과 그 뒤 수순을 모두 지운다. 커서가 그 안에 있으면 n의 부모로 옮긴다. */
  remove(n: HistoryNode) {
    const p = n.parent;
    if (!p) return;
    p.children.splice(p.children.indexOf(n), 1);
    if (p.lastChild === n) p.lastChild = p.children[0] ?? null;
    for (let c: HistoryNode | null = this.cursor; c; c = c.parent) {
      if (c === n) { this.cursor = p; break; }
    }
  }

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
