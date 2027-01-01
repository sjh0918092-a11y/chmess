// 연구 모드의 기록. 처음부터 트리로 저장해서, 나중에 분기 트리 UI와 국면 저장을 화면만 붙여 쓸 수 있게 한다.
import { effectOf, isPass, playMove } from './pass';
import type { AnyFamily, MoveEffect, Outcome } from './types';

export const RECORD_VERSION = 1;

/**
 * 기보의 노드 하나: [부모 번호(시작 국면 0), 수, 다시하기 대상이면 1 아니면 0, 주석].
 * 뒤쪽 칸은 필요할 때만 쓴다. 번호는 목록 순서 + 1
 */
export type RecordEntry = [number, unknown] | [number, unknown, 0 | 1] | [number, unknown, 0 | 1, string];

/** 주석 최대 길이 */
export const COMMENT_MAX = 200;

/** 저장하는 기보. 국면은 수를 다시 두어 만든다. */
export interface GameRecord {
  v: typeof RECORD_VERSION;
  family: string;
  params: unknown;
  nodes: RecordEntry[];
  /** 보던 국면의 번호 */
  cursor: number;
}

export interface HistoryNode {
  id: number;
  state: unknown;
  move: unknown | null;
  effect: MoveEffect | null;
  parent: HistoryNode | null;
  children: HistoryNode[];
  /** 다시하기가 따라갈 자식 */
  lastChild: HistoryNode | null;
  /** 이 수에 단 주석 */
  comment?: string;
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
      const next = playMove(this.family, cur.state, move);
      child = this.node(next, move, effectOf(this.family, cur.state, move, next), cur);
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

  /** n으로 옮기고, 처음부터 n까지 지나는 갈림길마다 그 길을 다시하기 대상으로 기억시킨다. */
  goTo(n: HistoryNode) {
    for (let c = n; c.parent; c = c.parent) c.parent.lastChild = c;
    this.cursor = n;
  }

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

  /** 주석을 단다. 앞뒤 공백을 빼고 비어 있으면 지운다. 길면 자른다. */
  setComment(n: HistoryNode, text: string) {
    const t = text.trim().slice(0, COMMENT_MAX);
    if (t) n.comment = t;
    else delete n.comment;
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

  /** 대국 한 판의 수순을 시작 국면부터 다시 두어 넣는다. 같은 수순이 있으면 그 가지를 따라간다. 커서는 끝 국면 */
  importLine(moves: unknown[]) {
    this.cursor = this.root;
    for (const m of moves) this.play(m);
  }

  /** 시작 국면을 뺀 노드 수 */
  size(): number {
    let n = 0;
    const stack = [...this.root.children];
    while (stack.length) { const c = stack.pop()!; n++; stack.push(...c.children); }
    return n;
  }

  /** 기보로: 수만 적고 국면은 적지 않는다. 긴 수순에서도 재귀하지 않게 노드를 평평한 목록으로 쓴다. */
  toRecord(params: unknown): GameRecord {
    const ids = new Map<HistoryNode, number>([[this.root, 0]]);
    const nodes: RecordEntry[] = [];
    // 너비 우선: 부모가 늘 자식보다 앞에 오고, 형제 순서(주 수순이 첫째)가 유지된다
    const queue: HistoryNode[] = [this.root];
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i];
      for (const c of p.children) {
        ids.set(c, nodes.length + 1);
        const last = p.lastChild === c ? 1 : 0;
        nodes.push(c.comment ? [ids.get(p)!, c.move, last, c.comment] : last ? [ids.get(p)!, c.move, 1] : [ids.get(p)!, c.move]);
        queue.push(c);
      }
    }
    return { v: RECORD_VERSION, family: this.family.id, params, nodes, cursor: ids.get(this.cursor) ?? 0 };
  }

  /**
   * 기보에서 트리를 다시 만든다. 계열이 다르거나 형식이 틀리면 null.
   * 규칙에 맞지 않는 수(레벨 규칙이 바뀐 경우 등)는 그 뒤 가지와 함께 버리고 버린 노드 수를 돌려준다.
   */
  static fromRecord(family: AnyFamily, start: unknown, record: unknown): { tree: HistoryTree; dropped: number } | null {
    const r = record as Partial<GameRecord> | null;
    if (!r || r.v !== RECORD_VERSION || r.family !== family.id || !Array.isArray(r.nodes)) return null;
    const tree = new HistoryTree(family, start);
    const byId: (HistoryNode | null)[] = [tree.root];
    const key = (m: unknown) => JSON.stringify(m);
    let dropped = 0;
    for (const e of r.nodes) {
      const parent = Array.isArray(e) && Number.isInteger(e[0]) ? byId[e[0]] ?? null : null;
      let child: HistoryNode | null = null;
      if (parent && e.length >= 2) {
        const ended = family.repetitionLimit ? tree.outcome(parent) : family.outcome(parent.state);
        const k = key(e[1]);
        const legal = !ended && (isPass(e[1]) || (family.isLegal ? family.isLegal(parent.state, e[1])
          : family.moves(parent.state).some((m) => key(m) === k)));
        if (legal && !parent.children.some((c) => key(c.move) === k)) {
          tree.cursor = parent;
          child = tree.play(e[1]);
          parent.lastChild = null;
          if (e[2] === 1) parent.lastChild = child;
          if (typeof e[3] === 'string') tree.setComment(child, e[3]);
        }
      }
      if (!child) dropped++;
      byId.push(child);
    }
    // 다시하기 대상이 없어진 곳은 주 수순을 따른다
    const stack = [tree.root];
    while (stack.length) {
      const n = stack.pop()!;
      if (!n.lastChild && n.children.length) n.lastChild = n.children[0];
      stack.push(...n.children);
    }
    tree.cursor = (Number.isInteger(r.cursor) && byId[r.cursor as number]) || tree.root;
    return { tree, dropped };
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
  // 수를 다 열거할 수 없는 계열(isLegal이 있는 계열)은 끝을 outcome으로만 판정한다
  if (!family.isLegal && family.moves(last).length === 0) return { draw: true };
  return null;
}
