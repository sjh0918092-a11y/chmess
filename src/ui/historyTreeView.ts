// 혼자 두기 수순 트리. 주 수순(첫째 자식)을 한 줄에 두 수(선공, 후공)씩 쓴다.
// 그 수 바로 아래에 주석, 그다음 그 수 대신 둘 수 있었던 분기(한 칸 들여 씀)를 쓴다 (Lichess와 같은 순서).
// 아래에 주석이나 분기가 붙는 선공 수는 그 뒤에서 줄을 끊고, 후공 수는 다음 줄에서 "1…"로 잇는다.
// 승부가 난 수순은 그 수순의 맨 끝(마지막 수의 주석과 분기 다음)에 결과를 한 줄 쓴다.
// 주석이 달린 후공 수도 선공 수와 같은 줄에 두지 않는다 (어느 수의 주석인지 헷갈리지 않게).
import type { AnyFamily, Outcome } from '../core/types';
import { moveLabel } from '../core/pass';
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

/** 승부가 난 수순의 끝에 적는 결과: 선공이 이겼으면 1-0, 후공이 이겼으면 0-1. 안 끝났거나 비겼으면 비운다 */
export function resultText(o: Outcome | null): string {
  return !o || 'draw' in o ? '' : o.winner === 0 ? '1-0' : '0-1';
}

/** 결과 줄. 적을 결과가 없으면 null */
export function resultRow(o: Outcome | null, ghost = false): HTMLElement | null {
  const text = resultText(o);
  return text ? h('div', { class: `mpair mresult${ghost ? ' ghost' : ''}` }, h('span', { class: 'mnum' }), h('span', {}, text)) : null;
}

/** 수 표기. 이 수로 판이 끝났으면 표시를 붙인다. */
export function nodeLabel(fam: AnyFamily, tree: HistoryTree, n: HistoryNode): string {
  const o = n.children.length ? null : tree.outcome(n);
  return moveLabel(fam, n.parent!.state, n.move) + endMark(o);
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
  // 지금 서 있는 수순: 처음부터 현재 수까지, 그리고 앞으로 버튼이 따라갈 수들
  const onPath = new Set(tree.path());
  for (let n = tree.cursor.lastChild; n; n = n.lastChild) onPath.add(n);
  const menu = (n: HistoryNode) => onMenu ? (e: Event) => {
    e.preventDefault();
    const m = e as MouseEvent;
    onMenu(n, m.clientX, m.clientY);
  } : undefined;
  const out: HTMLElement[] = [];
  const first = tree.root.children[0];
  if (first) line(out, first, 0);
  // 줄 번호: 그 줄의 수가 모두 지금 수순 밖이면 번호도 흐리게
  for (const el of out) {
    const rows = el.matches('.mpair') ? [el] : [...el.querySelectorAll<HTMLElement>('.mpair')];
    for (const r of rows) {
      if (!r.querySelector('.chip:not(.empty):not(.ghost)')) r.querySelector('.mnum')?.classList.add('ghost');
    }
  }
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

  /** 수 아래 주석. 지금 수순 밖의 수면 흐리게. 누르면 그 수로, 우클릭하면 그 수의 칸 */
  function note(n: HistoryNode): HTMLElement {
    return h('div', { class: `mnote${onPath.has(n) ? '' : ' ghost'}`, onclick: () => onPick(n), oncontextmenu: menu(n) }, n.comment!);
  }

  function line(container: HTMLElement[], start: HistoryNode, depth: number) {
    let row: HTMLElement | null = null;
    const newRow = (no: string): HTMLElement => {
      const r = h('div', { class: 'mpair' }, h('span', { class: 'mnum' }, no));
      container.push(r);
      row = r;
      return r;
    };
    const variations = (alts: HistoryNode[]) => {
      for (const alt of alts) {
        if (depth + 1 >= MAX_INDENT) { line(container, alt, depth + 1); continue; }
        const inner: HTMLElement[] = [];
        line(inner, alt, depth + 1);
        container.push(h('div', { class: 'mvar' }, ...inner));
      }
    };
    // 수 번호는 시작에서 한 번만 세고 줄을 따라 올린다 (긴 수순에서 매번 처음부터 세지 않게)
    let no = moveNumber(fam, start);
    let last = start;
    for (let n: HistoryNode | undefined = start; n; n = n.children[0]) {
      last = n;
      const byFirst = fam.toMove(n.parent!.state) === 0;
      const under = edit?.node === n ? edit.el : n.comment ? note(n) : null;
      // 이 수 대신 둘 수 있었던 분기. 분기 줄의 첫 수라면 그 형제는 바깥 줄이 이미 쓴다
      const alts = n === start && n.parent!.children[0] !== n ? [] : n.parent!.children.slice(1);
      if (byFirst) {
        newRow(`${no}.`).append(chip(n));
        no++;
      } else {
        const r: HTMLElement = (under ? null : row) ?? newRow(`${no - 1}…`);
        // 후공 수로 시작하는 줄은 선공 칸을 비워 둔다
        if (r.childElementCount === 1) r.append(h('span', { class: 'chip empty' }));
        r.append(chip(n));
      }
      if (under || alts.length) {
        if (under) container.push(under);
        variations(alts);
        row = null;
      } else if (!byFirst) row = null;
    }
    const result = resultRow(tree.outcome(last), !onPath.has(last));
    if (result) container.push(result);
  }
}
