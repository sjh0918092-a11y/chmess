// 레벨 화면: 규칙 카드 → [혼자 두기 | AI와 두기(연습)] → 답 고르기 → 증명 모드 → 해설
//
// 증명 (완벽한 AI 상대):
// - 선공 필승 / 후공 필승: 그 진영으로 두 판을 이긴다. 두 번째 판에서 AI는 첫 판과 다른 갈래로 받는다.
// - 무승부: 선공으로 한 판, 후공으로 한 판, 둘 다 지지 않는다.
// 실패해도 답이 틀렸는지 수를 잘못 뒀는지는 알려 주지 않는다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { candidates, chooseMove, pick } from '../../ai/tenacious';
import { outcomeWithRepetition, HistoryTree } from '../../core/historyTree';
import type { MoveEffect, Outcome, Player, Verdict } from '../../core/types';
import { decode } from '../../content/codec';
import explanations from '../../content/ko/explanations.json?encoded';
import { chapterTitles, levelTexts } from '../../content/ko/levels';
import { ui } from '../../content/ko/ui';
import { getFamily } from '../../families/registry';
import type { LevelDef, Phase } from '../../levels/levels';
import { chapters, levels, nextLevel } from '../../levels/levels';
import { keyMoves } from '../../solver/analysis';
import type { Solution } from '../../solver/retrograde';
import { solve } from '../../solver/retrograde';
import { progress } from '../../store/progress';
import { createView } from '../../views/registry';
import { fill, h, stars } from '../dom';

export function isUnlocked(lv: LevelDef): boolean {
  const i = levels.indexOf(lv);
  return i <= 0 || progress.level(levels[i - 1].id).cleared;
}

// 레벨마다 한 번만 푼다. 무거운 계열이 생기면 Web Worker나 미리 계산한 결과표로 바꾼다.
const solutions = new Map<string, Solution>();

const sideWord = (p: Player) => (p === 0 ? ui.black : ui.white);
const sideFull = (p: Player) => (p === 0 ? ui.blackFull : ui.whiteFull);
const moveKey = (m: unknown) => JSON.stringify(m);

function outcomeText(o: Outcome & { repetition?: boolean }): string {
  if ('winner' in o) return ui.win(sideWord(o.winner));
  return o.repetition ? ui.repetitionDraw : ui.draw;
}

type Mode = 'solo' | 'spar';

/** AI와 두는 한 판 (연습이든 증명이든) */
interface Match {
  side: Player;
  line: unknown[];
  moves: unknown[];
  effect: MoveEffect | null;
  busy: boolean;
  over: boolean;
  /** 이 수순을 따라오는 동안 AI가 처음 고를 수 있는 지점에서 다르게 받는다 */
  ref: unknown[] | null;
  deviated: boolean;
  onEnd: (o: Outcome) => void;
}

interface Proof {
  answer: Verdict;
  sides: Player[];
  index: number;
  firstMoves: unknown[] | null;
}

export function levelScreen(lv: LevelDef): Screen {
  progress.setLast(lv.id);
  const fam = getFamily(lv.family);
  const text = levelTexts[lv.id];
  const start = fam.init(lv.params);
  let sol = solutions.get(lv.id);
  if (!sol) { sol = solve(fam, start); solutions.set(lv.id, sol); }
  const solution = sol;

  const tree = new HistoryTree(fam, start);
  const view = createView(lv.family, lv.params);
  const shown = new Set<Phase>();
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const t = window.setTimeout(() => { timers.delete(t); fn(); }, ms);
    timers.add(t);
  };

  let mode: Mode = 'solo';
  let spar: Match | null = null;
  let proof: Proof | null = null;
  let match: Match | null = null; // 지금 화면에 있는 대국
  let modalOpen = false;

  // ---------- 뼈대 ----------
  const chIndex = chapters.findIndex((c) => c.id === lv.chapter);
  const runhead = h('div', { class: 'runhead' },
    h('span', { class: 'it' }, ui.chapterLabel(chIndex + 1, chapterTitles[lv.chapter] ?? '')),
    h('span', {}, `${lv.number} / ${levels.length}`));
  const backBtn = h('button', { class: 'link', onclick: () => go('contents') }, '← ' + ui.contents);
  const rulesBtn = h('button', { class: 'link', onclick: () => showRules(false) }, ui.rules);
  const lead = h('p', { class: 'lead' });
  const tabs = h('div', { class: 'segmented tabs', role: 'tablist' });
  const bubbleSlot = h('div', { class: 'bubble-slot' });
  const status = h('figcaption', { class: 'status', 'aria-live': 'polite' });
  const controls = h('div', { class: 'controls' });
  const movesEl = h('div', { class: 'moves' });
  const footer = h('div', { class: 'footer' });
  const overlay = h('div', { class: 'overlay-root' });

  // 데스크톱(넓은 화면): 상단 바 / [왼쪽: 목차·규칙 | 가운데: 종이 한 장(판) | 오른쪽: 수순·답 고르기] / 상태 표시줄
  // 모바일(좁은 화면): 한 열로 쌓이고, 상단 바·목차·상태 표시줄은 숨겨진다.
  // 나중에 분기 트리, 주석, 기보 분석은 오른쪽 패널에 붙인다.
  const rulesPanel = h('section', { class: 'panel rules-panel' },
    h('h2', { class: 'panel-title' }, ui.rules),
    h('ol', { class: 'rules' }, ...text.rules.map((r) => h('li', {}, r))));

  const tocPanel = h('nav', { class: 'panel toc-panel', 'aria-label': ui.contents },
    h('h2', { class: 'panel-title' }, ui.contents),
    ...chapters.map((ch, ci) => h('div', { class: 'toc-chapter' },
      h('p', { class: 'toc-ch' }, ui.chapterLabel(ci + 1, chapterTitles[ch.id] ?? '')),
      ...levels.filter((l) => l.chapter === ch.id).map((l) => {
        const open = isUnlocked(l);
        const pr = progress.level(l.id);
        return h('button', {
          class: `toc-row${l === lv ? ' cur' : ''}${open ? '' : ' locked'}`,
          disabled: !open || l === lv,
          'aria-current': l === lv ? 'page' : undefined,
          onclick: () => go('level-' + l.id),
        },
          h('span', { class: 'toc-num' }, String(l.number)),
          h('span', { class: 'toc-name' }, levelTexts[l.id]?.name ?? l.id),
          pr.cleared ? stars(pr.stars) : h('span', { class: 'tag' }, open ? '' : ui.locked));
      }))));

  const topbar = h('header', { class: 'topbar' },
    h('button', { class: 'brand', onclick: () => go('') }, ui.title),
    h('span', { class: 'crumb' },
      ui.chapterLabel(chIndex + 1, chapterTitles[lv.chapter] ?? ''), ' › ', ui.levelLabel(lv.number), ' ', text.name),
    h('nav', { class: 'topbar-nav' },
      h('button', { class: 'link', onclick: () => go('contents') }, ui.contents),
      h('button', { class: 'link', onclick: () => go('options') }, ui.options)));

  const sbMode = h('span', { class: 'sb-mode' });
  const sbTurn = h('span', { class: 'sb-turn' });
  const sbKeys = h('span', { class: 'sb-keys' });
  const statusbar = h('footer', { class: 'statusbar' }, sbMode, sbTurn, sbKeys);
  const starsLine = h('p', { class: 'stars-line' });

  const el = h('div', { class: 'screen level-screen' },
    topbar,
    runhead,
    h('nav', { class: 'topnav' }, backBtn, rulesBtn),
    h('div', { class: 'layout' },
      h('aside', { class: 'col-left' },
        tocPanel,
        rulesPanel,
        bubbleSlot,
      ),
      h('main', { class: 'stage' },
        h('div', { class: 'paper' },
          h('div', { class: 'level-head' },
            h('h1', {}, ui.levelLabel(lv.number), ' ', h('span', { class: 'name' }, text.name)),
            lead),
          tabs,
          controls,
          h('figure', { class: 'board-fig' }, h('div', { class: 'board-wrap' }, view.el), status),
        ),
      ),
      h('aside', { class: 'col-right' },
        movesEl,
        starsLine,
        footer,
      ),
    ),
    statusbar,
    overlay,
  );

  function updateStatusbar() {
    sbMode.textContent = proof ? `${ui.proof}: ${ui.verdict[proof.answer]}` : mode === 'solo' ? ui.modeSolo : ui.modeSpar;
    sbTurn.textContent = status.textContent ?? '';
    sbKeys.textContent = !proof && mode === 'solo' ? ui.shortcuts : '';
  }

  /** 수순을 한 줄에 두 수씩 (선공, 후공) 적는다 */
  function renderMoves(items: { label: string; cur: boolean; ghost?: boolean; onclick?: () => void }[]) {
    if (!items.length) {
      movesEl.replaceChildren(h('span', { class: 'moves-label' }, ui.moves), h('span', { class: 'fine' }, ui.noMoves));
      return;
    }
    const rows: HTMLElement[] = [];
    for (let i = 0; i < items.length; i += 2) {
      const cell = (it?: typeof items[number]) => !it ? h('span', { class: 'chip empty' })
        : it.onclick
          ? h('button', { class: `chip${it.ghost ? ' ghost' : ''}${it.cur ? ' cur' : ''}`, onclick: it.onclick }, it.label)
          : h('span', { class: `chip static${it.cur ? ' cur' : ''}` }, it.label);
      rows.push(h('span', { class: 'mpair' }, h('span', { class: 'mnum' }, `${i / 2 + 1}.`), cell(items[i]), cell(items[i + 1])));
    }
    movesEl.replaceChildren(h('span', { class: 'moves-label' }, ui.moves), h('div', { class: 'mlist' }, ...rows));
  }

  // ---------- 공용: 모달, 튜토리얼 ----------
  function openModal(content: HTMLElement, opts: { sheet?: boolean; dismissible?: boolean } = {}) {
    modalOpen = true;
    const box = h('div', { class: opts.sheet ? 'sheet' : 'modal', role: 'dialog', 'aria-modal': 'true' }, content);
    const back = h('div', { class: 'backdrop' }, box);
    const close = () => { back.remove(); modalOpen = overlay.childElementCount > 0; };
    if (opts.dismissible) back.addEventListener('click', (e) => { if (e.target === back) close(); });
    overlay.append(back);
    requestAnimationFrame(() => back.classList.add('in'));
    (box.querySelector('button.primary') as HTMLElement | null)?.focus();
    return close;
  }

  function tutorialFor(phase: Phase): string | null {
    const t = text.tutorial?.[phase];
    if (!t || shown.has(phase)) return null;
    shown.add(phase);
    return t;
  }

  function showBubble(phase: Phase) {
    const t = tutorialFor(phase);
    if (!t) return;
    bubbleSlot.replaceChildren(h('div', { class: 'bubble' }, h('p', {}, t),
      h('button', { class: 'link', onclick: () => bubbleSlot.replaceChildren() }, ui.ok)));
  }

  function showRules(first: boolean) {
    const tip = first ? tutorialFor('rules') : null;
    let close = () => {};
    close = openModal(h('div', { class: 'rule-card' },
      h('p', { class: 'kicker' }, ui.levelLabel(lv.number)),
      h('h2', {}, text.name),
      tip ? h('p', { class: 'callout' }, tip) : null,
      h('ol', { class: 'rules' }, ...text.rules.map((r) => h('li', {}, r))),
      h('button', { class: 'btn primary wide', onclick: () => { close(); if (first) showBubble('research'); } },
        first ? ui.startResearch : ui.ok),
    ), { dismissible: !first });
  }

  // ---------- 탭 ----------
  function renderTabs() {
    const tab = (m: Mode, label: string) => h('button', {
      class: mode === m ? 'on' : '', role: 'tab', 'aria-selected': String(mode === m),
      onclick: () => { mode = m; enterStudy(); },
    }, label);
    tabs.replaceChildren(tab('solo', ui.modeSolo), tab('spar', ui.modeSpar));
  }

  /** 연구 화면(혼자 두기 또는 연습 대국)으로 */
  function enterStudy() {
    proof = null;
    el.classList.remove('proving');
    backBtn.style.visibility = '';
    tabs.style.visibility = '';
    tocPanel.classList.remove('disabled');
    starsLine.textContent = ui.starsNow(progress.potentialStars(lv.id));
    renderTabs();
    footer.replaceChildren(h('button', { class: 'btn primary wide', onclick: showAnswerSheet }, ui.submit));
    if (mode === 'solo') {
      match = null;
      lead.textContent = ui.leadSolo;
      renderSolo();
    } else {
      showBubble('spar');
      if (!spar) spar = newMatch(0, null, () => {});
      match = spar;
      renderMatch(false);
      maybeAi();
    }
  }

  // ---------- 혼자 두기 ----------
  function renderSolo(animate = false) {
    const node = tree.cursor;
    const o = tree.outcome();
    const turn = fam.toMove(node.state) as Player;
    status.replaceChildren(o
      ? h('span', { class: 'result' }, outcomeText(o))
      : h('span', {}, ui.turn(sideWord(turn))));
    view.update(node.state, {
      interactive: !o,
      onMove: (m) => { tree.play(m); renderSolo(true); },
      effect: node.effect,
      animate,
    });
    const atRoot = !node.parent;
    controls.replaceChildren(
      h('button', { class: 'link', disabled: atRoot, onclick: () => { tree.toStart(); renderSolo(); } }, ui.toStart),
      h('button', { class: 'link', disabled: atRoot, onclick: () => { tree.undo(); renderSolo(); } }, ui.undo),
      h('button', { class: 'link', disabled: !node.lastChild, onclick: () => { tree.redo(); renderSolo(); } }, ui.redo),
    );
    const path = tree.path().slice(1);
    const future = tree.future();
    const item = (n: typeof node, ghost: boolean) => ({
      label: fam.label(n.parent!.state, n.move), cur: n === node, ghost,
      onclick: () => { tree.goTo(n); renderSolo(); },
    });
    renderMoves([...path.map((n) => item(n, false)), ...future.map((n) => item(n, true))]);
    updateStatusbar();
  }

  // ---------- AI와 두는 한 판 (연습, 증명 공용) ----------
  function newMatch(side: Player, ref: unknown[] | null, onEnd: (o: Outcome) => void): Match {
    return { side, line: [start], moves: [], effect: null, busy: false, over: false, ref, deviated: false, onEnd };
  }

  function startSpar(side: Player) {
    spar = newMatch(side, null, () => {});
    match = spar;
    renderMatch(false);
    maybeAi();
  }

  function renderMatch(animate: boolean) {
    const g = match!;
    const state = g.line[g.line.length - 1];
    const o = outcomeWithRepetition(fam, g.line);
    const turn = fam.toMove(state) as Player;
    if (proof) {
      const n = proof.sides.length;
      lead.textContent = ui.proofLead(ui.verdict[proof.answer], n > 1 ? ` · ${ui.gameOf(proof.index + 1, n)}` : '', sideFull(g.side))
        + (g.ref ? ' · ' + ui.differentReply : '');
    } else {
      lead.textContent = ui.leadSpar(sideWord(g.side));
    }
    status.replaceChildren(o
      ? h('span', { class: 'result' }, outcomeText(o))
      : turn === g.side
        ? h('span', {}, ui.yourTurn)
        : h('span', { class: 'thinking' }, ui.thinking));
    view.update(state, {
      interactive: !o && !g.over && !g.busy && turn === g.side,
      onMove: playerMove,
      effect: g.effect,
      animate,
    });
    if (!proof) {
      controls.replaceChildren(
        h('button', { class: 'link', onclick: () => startSpar(0) }, ui.sparNew(ui.black)),
        h('button', { class: 'link', onclick: () => startSpar(1) }, ui.sparNew(ui.white)),
      );
    }
    renderMoves(g.moves.map((m, i) => ({ label: fam.label(g.line[i], m), cur: i === g.moves.length - 1 })));
    updateStatusbar();
  }

  function push(g: Match, m: unknown) {
    const before = g.line[g.line.length - 1];
    const after = fam.play(before, m);
    g.effect = fam.effect?.(before, m, after) ?? null;
    g.line.push(after);
    g.moves.push(m);
  }

  function playerMove(m: unknown) {
    const g = match;
    if (!g || g.busy || g.over) return;
    push(g, m);
    renderMatch(true);
    if (!checkEnd(g)) maybeAi();
  }

  function aiMove(g: Match, state: unknown): unknown {
    if (g.ref && !g.deviated) {
      const ply = g.moves.length;
      const same = g.moves.every((m, i) => moveKey(m) === moveKey(g.ref![i]));
      if (same && ply < g.ref.length) {
        const prev = moveKey(g.ref[ply]);
        const c = candidates(fam, solution, state);
        const alt = c.best.filter((m) => moveKey(m) !== prev);
        const alt2 = c.equal.filter((m) => moveKey(m) !== prev);
        if (alt.length || alt2.length) { g.deviated = true; return pick(alt.length ? alt : alt2); }
      } else g.deviated = true;
    }
    return chooseMove(fam, solution, state);
  }

  function maybeAi() {
    const g = match;
    if (!g || g.over || g.busy) return;
    const state = g.line[g.line.length - 1];
    if (outcomeWithRepetition(fam, g.line) || fam.toMove(state) === g.side) return;
    g.busy = true;
    renderMatch(false);
    const delay = progress.get().settings.aiSpeed === 'fast' ? 220 : 600;
    later(() => {
      if (match !== g) { g.busy = false; return; }
      push(g, aiMove(g, state));
      g.busy = false;
      renderMatch(true);
      checkEnd(g);
    }, delay);
  }

  function checkEnd(g: Match): boolean {
    const o = outcomeWithRepetition(fam, g.line);
    if (!o) return false;
    g.over = true;
    g.onEnd(o);
    return true;
  }

  // ---------- 답 고르기 ----------
  function showAnswerSheet() {
    const tip = tutorialFor('answer');
    let close = () => {};
    const body = h('div', { class: 'answer' });
    const pickView = () => fill(body,
      h('h2', {}, ui.chooseTitle),
      tip ? h('p', { class: 'callout' }, tip) : null,
      h('div', { class: 'verdicts' }, ...(['FIRST', 'SECOND', 'DRAW'] as Verdict[]).map((v) =>
        h('button', { class: `verdict v-${v.toLowerCase()}`, onclick: () => confirmView(v) },
          h('span', { class: 'v-name' }, ui.verdict[v]),
          h('span', { class: 'v-hint' }, ui.verdictHint[v])))),
      h('p', { class: 'fine center' }, ui.starsNow(progress.potentialStars(lv.id))),
      h('button', { class: 'btn wide', onclick: () => close() }, ui.cancel),
    );
    const confirmView = (v: Verdict) => fill(body,
      h('p', { class: 'kicker' }, ui.proof),
      h('h2', { class: 'big-verdict' }, ui.verdict[v]),
      h('p', {}, ui.verdictHint[v]),
      h('p', { class: 'fine' }, ui.chooseNote),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => { close(); startProof(v); } }, ui.beginProof),
        h('button', { class: 'btn', onclick: pickView }, ui.cancel)),
    );
    pickView();
    close = openModal(body, { sheet: true, dismissible: true });
  }

  // ---------- 증명 모드 ----------
  function startProof(answer: Verdict) {
    const sides: Player[] = answer === 'FIRST' ? [0, 0] : answer === 'SECOND' ? [1, 1] : [0, 1];
    proof = { answer, sides, index: 0, firstMoves: null };
    el.classList.add('proving');
    backBtn.style.visibility = 'hidden';
    tabs.style.visibility = 'hidden';
    tocPanel.classList.add('disabled'); // 증명 중에는 다른 레벨로 못 간다
    starsLine.textContent = '';
    bubbleSlot.replaceChildren();
    footer.replaceChildren();
    showBubble('proof');
    startProofGame();
  }

  function startProofGame() {
    const p = proof!;
    const side = p.sides[p.index];
    // 같은 진영으로 두 번째 판이면 첫 판과 다른 갈래로 받는다
    const ref = p.index > 0 && p.sides[p.index - 1] === side ? p.firstMoves : null;
    match = newMatch(side, ref, (o) => proofGameEnded(o));
    let armed = false;
    const resign = h('button', { class: 'link danger' }, ui.resign);
    resign.addEventListener('click', () => {
      if (!proof || !match || match.over) return;
      if (!armed) {
        armed = true; resign.textContent = ui.resign + '?';
        later(() => { armed = false; resign.textContent = ui.resign; }, 2500);
        return;
      }
      match.over = true;
      progress.fail(lv.id);
      showFail();
    });
    controls.replaceChildren(resign);
    renderMatch(false);
    maybeAi();
  }

  function proofGameEnded(o: Outcome) {
    const p = proof!;
    const g = match!;
    const won = 'winner' in o && o.winner === g.side;
    const lost = 'winner' in o && o.winner !== g.side;
    const pass = p.answer === 'DRAW' ? !lost : won;
    if (!pass) progress.fail(lv.id); // 바로 기록: 결과 화면 전에 빠져나가도 실패로 남는다
    later(() => {
      if (proof !== p) return;
      if (!pass) { showFail(); return; }
      if (p.index === 0) p.firstMoves = g.moves.slice();
      if (p.index + 1 < p.sides.length) showBreak();
      else solved(p.answer);
    }, 900);
  }

  function showBreak() {
    const p = proof!;
    const next = p.sides[p.index + 1];
    const same = next === p.sides[p.index];
    let close = () => {};
    close = openModal(h('div', { class: 'result-card' },
      h('h2', {}, same ? ui.gameWon : ui.gamePassed),
      h('p', {}, same ? ui.againSame(sideWord(next)) : ui.nowAs(sideFull(next))),
      h('button', { class: 'btn primary wide', onclick: () => { close(); p.index++; startProofGame(); } }, ui.nextGame),
    ));
  }

  function showFail() {
    controls.replaceChildren();
    let close = () => {};
    close = openModal(h('div', { class: 'result-card' },
      h('p', { class: 'kicker' }, ui.proof),
      h('h2', {}, ui.failTitle),
      h('p', {}, ui.failBody),
      h('p', { class: 'fine' }, ui.failStars(progress.potentialStars(lv.id))),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => { close(); enterStudy(); } }, ui.backToResearch),
        h('button', { class: 'btn', onclick: () => { close(); go('contents'); } }, ui.contents)),
    ));
    proof = null;
  }

  function solved(verdict: Verdict) {
    controls.replaceChildren();
    const wasCleared = progress.level(lv.id).cleared;
    const got = progress.clear(lv.id);
    const km = keyMoves(fam, solution, start);
    let mini: HTMLElement | null = null;
    if (!km.all && km.moves.length) {
      const mv = createView(lv.family, lv.params);
      mv.update(start, { interactive: false, highlight: km.moves });
      mini = h('figure', { class: 'mini' }, mv.el,
        h('figcaption', {}, verdict === 'DRAW' ? ui.keyDraw : ui.keyWin));
    }
    const nl = nextLevel(lv.id);
    proof = null;
    let close = () => {};
    close = openModal(h('div', { class: 'result-card success' },
      h('p', { class: 'kicker' }, ui.successTitle),
      stars(got),
      h('h2', {}, `${text.name}: ${ui.verdict[verdict]}`),
      h('p', { class: 'explain' }, explanations[lv.id] ? decode(explanations[lv.id]) : ''),
      mini,
      wasCleared ? h('p', { class: 'fine' }, ui.replayNote) : null,
      nl ? null : h('p', { class: 'fine' }, ui.demoEnd),
      h('div', { class: 'row' },
        nl ? h('button', { class: 'btn primary', onclick: () => { close(); go('level-' + nl.id); } }, ui.nextLevel) : null,
        h('button', { class: nl ? 'btn' : 'btn primary', onclick: () => { close(); go('contents'); } }, ui.contents)),
    ));
  }

  // ---------- 키보드 ----------
  const onKey = (e: KeyboardEvent) => {
    if (proof || mode !== 'solo' || modalOpen) return;
    if (e.key === 'ArrowLeft') { tree.undo(); renderSolo(); }
    else if (e.key === 'ArrowRight') { tree.redo(); renderSolo(); }
    else if (e.key === 'Home') { tree.toStart(); renderSolo(); }
  };
  window.addEventListener('keydown', onKey);

  enterStudy();
  showRules(true);

  return {
    el,
    dispose() {
      window.removeEventListener('keydown', onKey);
      timers.forEach(clearTimeout);
      // 증명 도중에 나가면 실패로 친다
      if (proof && match && !match.over) progress.fail(lv.id);
    },
  };
}
