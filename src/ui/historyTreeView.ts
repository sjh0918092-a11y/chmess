// 혼자 두기 수순 트리. 주 수순(첫째 자식)을 한 줄에 두 수(선공, 후공)씩 쓰고,
// 분기는 "갈라지는 국면을 만든 수"가 있는 줄 바로 아래에 한 칸 들여 쓴다.
// 주석은 그 수 바로 아래 줄에 쓴다. 주석이 달린 수는 선공이든 후공이든 혼자 한 줄에 둔다:
// 선공 수 뒤에서 줄을 끊고 후공 수는 "1…"로 다음 줄에서 잇고, 후공 수는 그 앞에서 줄을 끊어 "1…"로 쓴다.
import type { AnyFamily, Outcome } from '../core/types';
import type { HistoryNode, HistoryTree } from '../core/historyTree';
import { h } from './dom';

/** 이 깊이부터는 더 들여 쓰지 않는다 (좁은 오른쪽 칸) */
const MAX_INDENT = 3;

/** 수 번호: 선공 수마다 1씩 오른다 */
export function moveNumber(fam: AnyFamily, n: HistoryNode): number {
  let k = 0;
  for (let p = n.parent; p && p.parent; p = p.parent) if (fam.toMove(p.parent.state) === 0) k++;
  return k + 1;
}

/** 판을 끝낸 수 뒤에 붙는 표시: 승패가 났으면 #, 비겼으면 = */
export function endMark(o: Outcome | null): string {
  return !o ? '' : 'draw' in o ? '=' : '#';
}

/** 수 표기. 이 수로 판이 끝났으면 표시를 붙인다. */
export function nodeLabel(fam: AnyFamily, tree: HistoryTree, n: HistoryNode): string {
  const o = n.children.length ? null : tree.outcome(n);
  return fam.label(n.parent!.state, n.move) + endMark(o);
}

/** "3. 2개" 또는 "2… 1개#" 꼴의 수 이름 */
export function moveName(fam: AnyFamily, tree: HistoryTree, n: HistoryNode): string {
  const first = fam.toMove(n.parent!.state) === 0;
  const no = moveNumber(fam, n);
  return `${first ? `${no}.` : `${no - 1}…`} ${nodeLabel(fam, tree, n)}`;
}

/**
 * onMenu: 수를 우클릭했을 때 (그 수와 마우스 위치).
 * edit: 주석을 쓰는 중인 수와 입력칸. 그 수의 주석 자리에 입력칸을 둔다.
 */
export function renderHistoryTree(fam: AnyFamily, tree: HistoryTree, onPick: (n: HistoryNode) => void,
  onMenu?: (n: HistoryNode, x: number, y: number) => void,
  edit?: { node: HistoryNode; el: HTMLElement }): HTMLElement[] {
  const onPath = new Set(tree.path());
  const menu = (n: HistoryNode) => onMenu ? (e: Event) => {
    e.preventDefault();
    const m = e as MouseEvent;
    onMenu(n, m.clientX, m.clientY);
  } : undefined;
  const out: HTMLElement[] = [];
  const first = tree.root.children[0];
  if (first) line(out, first, 0);
  return out;

  function chip(n: HistoryNode): HTMLElement {
    const cur = n === tree.cursor;
    return h('button', {
      class: `chip${cur ? ' cur' : onPath.has(n) ? '' : ' ghost'}`, type: 'button',
      'aria-current': cur ? 'true' : undefined,
      onclick: () => onPick(n),
      oncontextmenu: menu(n),
    }, nodeLabel(fam, tree, n));
  }

  /** 수 아래 주석. 누르면 그 수로, 우클릭하면 그 수의 칸 */
  function note(n: HistoryNode): HTMLElement {
    return h('div', { class: 'mnote', onclick: () => onPick(n), oncontextmenu: menu(n) }, n.comment!);
  }

  function line(container: HTMLElement[], start: HistoryNode, depth: number) {
    const cur: { row: HTMLElement | null; pending: HistoryNode[] } = {
      row: null,
      pending: start.parent!.children[0] === start ? start.parent!.children.slice(1) : [],
    };
    const flush = () => {
      for (const alt of cur.pending) {
        if (depth + 1 >= MAX_INDENT) { line(container, alt, depth + 1); continue; }
        const inner: HTMLElement[] = [];
        line(inner, alt, depth + 1);
        container.push(h('div', { class: 'mvar' }, ...inner));
      }
      cur.pending = [];
      cur.row = null;
    };
    const newRow = (no: string): HTMLElement => {
      const row = h('div', { class: 'mpair' }, h('span', { class: 'mnum' }, no));
      container.push(row);
      cur.row = row;
      return row;
    };
    // 수 번호는 시작에서 한 번만 세고 줄을 따라 올린다 (긴 수순에서 매번 처음부터 세지 않게)
    let no = moveNumber(fam, start);
    for (let n: HistoryNode | undefined = start; n; n = n.children[0]) {
      const byFirst = fam.toMove(n.parent!.state) === 0;
      const under = edit?.node === n ? edit.el : n.comment ? note(n) : null;
      if (byFirst) {
        if (cur.row) flush();
        newRow(`${no}.`).append(chip(n));
      } else {
        // 주석이 달린 후공 수는 선공 수와 같은 줄에 두지 않는다 (어느 수의 주석인지 헷갈리지 않게)
        if (under && cur.row) flush();
        // 후공 수로 시작하는 줄은 선공 칸을 비워 둔다
        const row = cur.row ?? newRow(`${no - 1}…`);
        if (row.childElementCount === 1) row.append(h('span', { class: 'chip empty' }));
        row.append(chip(n));
      }
      cur.pending.push(...n.children.slice(1));
      if (byFirst) no++;
      if (under) { container.push(under); flush(); }
      else if (!byFirst) flush();
    }
    if (cur.row || cur.pending.length) flush();
  }
}
