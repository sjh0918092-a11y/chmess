// 레벨 화면: 규칙 카드 → [혼자 두기 | AI와 두기(연습)] → 답 고르기 → 증명 모드 → 클리어
//
// 증명 (완벽한 AI 상대):
// - 선공 필승 / 후공 필승: 그 진영으로 한 판을 이긴다.
// - 무승부: 선공으로 한 판, 후공으로 한 판, 둘 다 지지 않는다.
// 실패해도 답이 틀렸는지 수를 잘못 뒀는지는 알려 주지 않는다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { chooseMove } from '../../ai/tenacious';
import { outcomeWithRepetition, HistoryTree } from '../../core/historyTree';
import type { MoveEffect, Outcome, Player, Verdict } from '../../core/types';
import { chapterTitles, levelTexts } from '../../content/ko/levels';
import { ui } from '../../content/ko/ui';
import { getFamily } from '../../families/registry';
import type { LevelDef, Phase } from '../../levels/levels';
import { chapters, levels, nextLevel, chapterLevels as levelsInChapter } from '../../levels/levels';
import type { Solution } from '../../solver/retrograde';
import { solve } from '../../solver/retrograde';
import { progress } from '../../store/progress';
import { createView } from '../../views/registry';
import { fill, flagIcon, h } from '../dom';
import { soulBadge, soulNumber } from '../soul';
import { createCalculator } from '../calculator';

// 레벨마다 한 번만 푼다. 무거운 계열이 생기면 Web Worker나 미리 계산한 결과표로 바꾼다.
const solutions = new Map<string, Solution>();

const sideWord = (p: Player) => (p === 0 ? ui.black : ui.white);
const sideFull = (p: Player) => (p === 0 ? ui.blackFull : ui.whiteFull);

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
  onEnd: (o: Outcome) => void;
  /** 기보에서 보고 있는 국면 번호 (line의 인덱스). 마지막이면 최신 국면 */
  view: number;
}

interface Proof {
  answer: Verdict;
  sides: Player[];
  index: number;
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
  const chapterLevels = levels.filter((l) => l.chapter === lv.chapter);
  const levelNumber = ui.levelLabel(chIndex + 1, chapterLevels.indexOf(lv) + 1);
  const runhead = h('div', { class: 'runhead' },
    h('span', { class: 'it' }, ui.chapterLabel(chIndex + 1, chapterTitles[lv.chapter] ?? '')),
    h('span', {}, `${levelNumber} / ${chapterLevels.length}`));
  const backBtn = h('button', { class: 'link', onclick: () => go('contents') }, '← ' + ui.contents);
  const rulesBtn = h('button', { class: 'link', onclick: () => showRules(false) }, ui.rules);
  const lead = h('p', { class: 'lead' });
  const tabs = h('div', { class: 'segmented tabs', role: 'tablist' });
  const bubbleSlot = h('div', { class: 'bubble-slot' });
  const status = h('figcaption', { class: 'status', 'aria-live': 'polite' });
  const controls = h('div', { class: 'controls' }); // 판과 수순 초기화
  const actions = h('div', { class: 'actions' }); // 새 게임 · 포기
  const movesList = h('div', { class: 'mlist' });
  const moveNav = h('nav', { class: 'move-nav', 'aria-label': ui.moveNavigation });
  const movesEl = h('div', { class: 'moves', role: 'region', 'aria-label': ui.moves },
    h('span', { class: 'moves-label' }, ui.moves), movesList, moveNav);
  const footer = h('div', { class: 'footer' });
  const overlay = h('div', { class: 'overlay-root' });

  // 데스크톱(넓은 화면): 상단 바 / [왼쪽: 규칙 | 가운데: 종이 한 장(판) | 오른쪽: 수순·정답 선택]
  // 모바일(좁은 화면): 한 열로 쌓이고, 상단 바·규칙 패널은 숨겨진다.
  // 나중에 분기 트리, 주석, 기보 분석은 오른쪽 패널에 붙인다.
  const rulesPanel = h('section', { class: 'panel rules-panel', 'aria-label': ui.rules },
    h('h2', { class: 'panel-title' }, ui.rules),
    h('ol', { class: 'rules' }, ...text.rules.map((r) => h('li', {}, r))));

  const soulLine = h('div', { class: 'soul-line' });
  const soulLabel = (n: number) => ui.soul(soulNumber(n));
  function renderSoul() {
    soulLine.replaceChildren(soulBadge(progress.soul(), { label: soulLabel(progress.soul()) }));
  }

  const topbar = h('header', { class: 'topbar' },
    h('span', { class: 'crumb' },
      ui.chapterLabel(chIndex + 1, chapterTitles[lv.chapter] ?? ''), ' › ', levelNumber, '. ', text.name),
    h('nav', { class: 'topbar-nav' },
      h('button', { class: 'link', onclick: () => go('') }, ui.home),
      h('button', { class: 'link', onclick: () => go('contents') }, ui.contents),
      h('button', { class: 'link', onclick: () => go('options') }, ui.options)));

  const el = h('div', { class: `screen level-screen${lv.calculator ? ' with-calculator' : ''}` },
    topbar,
    runhead,
    h('nav', { class: 'topnav' }, backBtn, rulesBtn),
    h('div', { class: 'layout' },
      h('aside', { class: 'col-left' },
        rulesPanel,
        bubbleSlot,
      ),
      h('main', { class: 'stage' },
        h('div', { class: 'paper' },
          h('div', { class: 'level-head' },
            h('h1', {}, levelNumber, '. ', h('span', { class: 'name' }, text.name)),
            lead),
          soulLine,
          actions,
          tabs,
          controls,
          h('figure', { class: `board-fig${lv.calculator ? ' with-calculator' : ''}` },
            h('div', { class: 'board-wrap' }, view.el), status,
            lv.calculator ? createCalculator() : null),
        ),
      ),
      h('aside', { class: 'col-right' },
        movesEl,
        footer,
      ),
    ),
    overlay,
  );


  /** 수순을 한 줄에 두 수씩 (선공, 후공) 적는다 */
  function renderMoves(items: { label: string; cur: boolean; ghost?: boolean; onclick?: () => void }[]) {
    const rows: HTMLElement[] = [];
    for (let i = 0; i < items.length; i += 2) {
      const cell = (it?: typeof items[number]) => !it ? h('span', { class: 'chip empty' })
        : it.onclick
          ? h('button', { class: `chip${it.ghost ? ' ghost' : ''}${it.cur ? ' cur' : ''}`, onclick: it.onclick }, it.label)
          : h('span', { class: `chip static${it.cur ? ' cur' : ''}` }, it.label);
      rows.push(h('span', { class: 'mpair' }, h('span', { class: 'mnum' }, `${i / 2 + 1}.`), cell(items[i]), cell(items[i + 1])));
    }
    movesList.replaceChildren(...rows);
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
    (box.querySelector('button.primary') as HTMLElement | null)?.focus({ preventScroll: true });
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
      h('h2', {}, `${levelNumber}. ${text.name}`),
      tip ? h('p', { class: 'callout' }, tip) : null,
      h('ol', { class: 'rules' }, ...text.rules.map((r) => h('li', {}, r))),
      h('button', { class: 'btn primary wide', onclick: () => { close(); if (first) showBubble('research'); } },
        first ? ui.startResearch : ui.ok),
    ), { dismissible: !first });
    progress.markRulesSeen(lv.id);
  }

  // ---------- 탭 ----------
  function renderTabs() {
    const tab = (m: Mode, ...label: (string | Node)[]) => h('button', {
      class: mode === m ? 'on' : '', role: 'tab', 'aria-selected': String(mode === m),
      onclick: () => { mode = m; enterStudy(); },
    }, ...label);
    // 봇과 두기에는 한 판 값(영혼 1)을 붙인다. 선택된 탭은 바탕이 어두워 아이콘을 밝게 칠한다.
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    const cost = soulBadge(1, { label: ui.sparCost, size: 19, ...(mode === 'spar' ? { ink: bg } : {}) });
    cost.classList.add('tab-cost');
    tabs.replaceChildren(tab('solo', ui.modeSolo), tab('spar', ui.modeSpar, cost));
  }

  /** 연구 화면(혼자 두기 또는 연습 대국)으로 */
  function enterStudy() {
    proof = null;
    el.classList.remove('proving');
    backBtn.style.visibility = '';
    tabs.style.visibility = '';
    renderSoul();
    renderTabs();
    footer.replaceChildren(h('button', { class: 'btn primary wide', onclick: showAnswerSheet }, ui.submit));
    if (mode === 'solo') {
      match = null;
      lead.textContent = ui.leadSolo;
      renderSolo();
    } else {
      showBubble('spar');
      match = spar;
      if (!spar) { renderSparPicker(); return; }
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
    renderNavigation(tree.root.children.length > 0, !atRoot, !!node.lastChild,
      () => { tree.reset(); renderSolo(); }, () => { tree.undo(); renderSolo(); }, () => { tree.redo(); renderSolo(); });
    actions.replaceChildren();
    const path = tree.path().slice(1);
    const future = tree.future();
    const item = (n: typeof node, ghost: boolean) => ({
      label: fam.label(n.parent!.state, n.move), cur: n === node, ghost,
      onclick: () => { tree.goTo(n); renderSolo(); },
    });
    renderMoves([...path.map((n) => item(n, false)), ...future.map((n) => item(n, true))]);
  }

  function renderNavigation(canReset: boolean, canBack: boolean, canFwd: boolean,
    reset: () => void, back: () => void, fwd: () => void) {
    controls.replaceChildren(h('button', {
      class: 'link', type: 'button', disabled: !canReset, title: ui.resetMovesHint, onclick: reset,
    }, ui.resetMoves));
    moveNav.replaceChildren(
      h('button', {
        class: 'btn small', type: 'button', disabled: !canBack,
        'aria-label': ui.undo, title: ui.undo, onclick: back,
      }, '<'),
      h('button', {
        class: 'btn small', type: 'button', disabled: !canFwd,
        'aria-label': ui.redo, title: ui.redo, onclick: fwd,
      }, '>'),
    );
  }

  // ---------- AI와 두는 한 판 (연습, 증명 공용) ----------
  function newMatch(side: Player, onEnd: (o: Outcome) => void): Match {
    return { side, line: [start], moves: [], effect: null, busy: false, over: false, onEnd, view: 0 };
  }

  /** 연습 대국 진입: 선후공을 고르는 순간 영혼 1을 내고 시작한다. */
  function renderSparPicker() {
    spar = null;
    match = null;
    lead.textContent = ui.sparPick;
    renderSoul();
    view.update(start, { interactive: false, onMove: () => {}, effect: null, animate: false });
    const can = progress.canSpar();
    status.replaceChildren(can
      ? h('span', { class: 'spar-pick' },
        h('button', { class: 'btn', type: 'button', onclick: () => startSpar(0) }, ui.sparStart(ui.black)),
        h('button', { class: 'btn', type: 'button', onclick: () => startSpar(1) }, ui.sparStart(ui.white)))
      : h('span', {}, ui.noSoul));
    renderNavigation(false, false, false, () => {}, () => {}, () => {});
    actions.replaceChildren();
    renderMoves([]);
  }

  function startSpar(side: Player) {
    if (!progress.paySpar()) { renderSparPicker(); return; }
    spar = newMatch(side, () => {});
    match = spar;
    renderMatch(false);
    maybeAi();
  }

  /** 기보를 넘겨 볼 수 있는가: 대국이 끝났거나, 봇이 생각 중이 아닌 내 차례 */
  function canReview(g: Match): boolean {
    if (g.over) return true;
    const latest = g.line[g.line.length - 1];
    return !g.busy && fam.toMove(latest) === g.side;
  }

  function seek(i: number) {
    const g = match;
    if (!g || !canReview(g)) return;
    g.view = Math.max(0, Math.min(g.line.length - 1, i));
    renderMatch(false);
  }

  function renderMatch(animate: boolean) {
    const g = match!;
    const last = g.line.length - 1;
    const atLatest = g.view === last;
    const state = g.line[last];
    const shown = g.line[g.view];
    const o = outcomeWithRepetition(fam, g.line);
    const turn = fam.toMove(state) as Player;
    if (proof) {
      const n = proof.sides.length;
      lead.textContent = ui.proofLead(ui.verdict[proof.answer], n > 1 ? ` · ${ui.gameOf(proof.index + 1, n)}` : '', sideFull(g.side));
    } else {
      lead.textContent = ui.leadSpar(sideWord(g.side));
    }
    renderSoul();
    status.replaceChildren(!atLatest
      ? h('span', {}, ui.reviewing(g.view, last))
      : o
        ? h('span', { class: 'result' }, outcomeText(o))
        : turn === g.side
          ? h('span', {}, ui.yourTurn)
          : h('span', { class: 'thinking' }, ui.thinking));
    // 지난 국면을 보는 중에는 둘 수 없다
    const effect = atLatest ? g.effect
      : g.view > 0 ? fam.effect?.(g.line[g.view - 1], g.moves[g.view - 1], shown) ?? null : null;
    view.update(shown, {
      interactive: atLatest && !o && !g.over && !g.busy && turn === g.side,
      onMove: playerMove,
      effect,
      animate: animate && atLatest,
    });
    const can = canReview(g);
    // 연습 대국의 초기화는 새 판이므로 두지 않는다. 새 게임은 선후공 고르기로 돌아간다(값은 거기서 낸다).
    renderNavigation(false, can && g.view > 0, can && !atLatest,
      () => {}, () => seek(g.view - 1), () => seek(g.view + 1));
    if (!proof) actions.replaceChildren(h('button', { class: 'link', onclick: renderSparPicker }, ui.sparNew));
    renderMoves(g.moves.map((m, i) => ({
      label: fam.label(g.line[i], m), cur: i + 1 === g.view,
      onclick: can ? () => seek(i + 1) : undefined,
    })));
  }

  function push(g: Match, m: unknown) {
    const before = g.line[g.line.length - 1];
    const after = fam.play(before, m);
    g.effect = fam.effect?.(before, m, after) ?? null;
    g.line.push(after);
    g.moves.push(m);
    g.view = g.line.length - 1;
  }

  function playerMove(m: unknown) {
    const g = match;
    if (!g || g.busy || g.over || g.view !== g.line.length - 1) return;
    push(g, m);
    renderMatch(true);
    if (!checkEnd(g)) maybeAi();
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
      // 다른 대국으로 바뀌었거나 포기로 끝난 대국이면 두지 않는다
      if (match !== g || g.over) { g.busy = false; return; }
      push(g, chooseMove(fam, solution, state));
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
    let close = () => {};
    const body = h('div', { class: 'answer' });
    const pickView = () => fill(body,
      h('div', { class: 'verdicts' }, ...(['FIRST', 'SECOND', 'DRAW'] as Verdict[]).map((v) =>
        h('button', { class: `verdict v-${v.toLowerCase()}`, onclick: () => confirmView(v) },
          h('span', { class: 'v-name' }, ui.verdict[v]),
          h('span', { class: 'v-hint' }, ui.verdictHint[v])))),
      h('p', { class: 'center fine' }, progress.level(lv.id).cleared ? ui.proofStakesCleared : ui.proofStakes),
      h('button', { class: 'btn wide', onclick: () => close() }, ui.cancel),
    );
    const confirmView = (v: Verdict) => fill(body,
      h('h2', { class: 'big-verdict' }, ui.verdict[v]),
      h('p', {}, ui.verdictHint[v]),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => { close(); startProof(v); } }, ui.beginProof),
        h('button', { class: 'btn', onclick: pickView }, ui.cancel)),
    );
    pickView();
    close = openModal(body, { sheet: true, dismissible: true });
  }

  // ---------- 증명 모드 ----------
  function startProof(answer: Verdict) {
    const sides: Player[] = answer === 'FIRST' ? [0] : answer === 'SECOND' ? [1] : [0, 1];
    proof = { answer, sides, index: 0 };
    el.classList.add('proving');
    backBtn.style.visibility = 'hidden';
    tabs.style.visibility = 'hidden';
    bubbleSlot.replaceChildren();
    footer.replaceChildren();
    showBubble('proof');
    startProofGame();
  }

  function startProofGame() {
    const p = proof!;
    const side = p.sides[p.index];
    match = newMatch(side, (o) => proofGameEnded(o));
    let armed = false;
    // 포기: 빨간 바탕의 흰 깃발. 한 번 누르면 "포기?"가 붙고, 3초 안에 다시 누르면 포기
    const resignLabel = h('span', { class: 'resign-label' });
    const resign = h('button', { class: 'resign', type: 'button', 'aria-label': ui.resign }, flagIcon(), resignLabel);
    resign.addEventListener('click', () => {
      if (!proof || !match || match.over) return;
      if (!armed) {
        armed = true;
        resign.classList.add('armed');
        resignLabel.textContent = ui.resign + '?';
        later(() => { armed = false; resign.classList.remove('armed'); resignLabel.textContent = ''; }, 3000);
        return;
      }
      match.over = true;
      showFail(progress.fail(lv.id));
    });
    actions.replaceChildren(resign);
    renderMatch(false);
    maybeAi();
  }

  function proofGameEnded(o: Outcome) {
    const p = proof!;
    const g = match!;
    const won = 'winner' in o && o.winner === g.side;
    const lost = 'winner' in o && o.winner !== g.side;
    const pass = p.answer === 'DRAW' ? !lost : won;
    // 바로 기록: 결과 화면 전에 빠져나가도 실패나 클리어가 남는다
    const last = p.index + 1 === p.sides.length;
    const soulLost = !pass ? progress.fail(lv.id) : 0;
    const gained = pass && last ? progress.clear(lv.id) : 0;
    later(() => {
      if (proof !== p) return;
      if (!pass) { showFail(soulLost); return; }
      if (!last) showBreak();
      else solved(p.answer, gained);
    }, 900);
  }

  function showBreak() {
    const p = proof!;
    const next = p.sides[p.index + 1];
    const same = next === p.sides[p.index];
    let close = () => {};
    close = openModal(h('div', { class: 'result-card' },
      h('h2', {}, same ? ui.gameWon : ui.gamePassed),
      h('p', {}, ui.againSame(sideFull(next))),
      h('button', { class: 'btn primary wide', onclick: () => { close(); p.index++; startProofGame(); } }, ui.nextGame),
    ));
  }

  /** 영혼 값과 이번 변화. delta는 이번에 바뀐 양 */
  function soulResult(delta: number): HTMLElement {
    renderSoul();
    const n = progress.soul();
    return h('p', { class: 'center' }, soulBadge(n, {
      label: delta ? ui.soulChange(soulNumber(n - delta), soulNumber(n)) : soulLabel(n),
      from: n - delta, size: 57,
    }));
  }

  function showFail(lost: number) {
    actions.replaceChildren();
    let close = () => {};
    close = openModal(h('div', { class: 'result-card' },
      h('p', { class: 'kicker' }, ui.proof),
      h('h2', {}, ui.failTitle),
      soulResult(-lost),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => { close(); enterStudy(); } }, ui.backToResearch),
        h('button', { class: 'btn', onclick: () => { close(); go('contents'); } }, ui.contents)),
    ));
    proof = null;
  }

  function solved(verdict: Verdict, gained: number) {
    actions.replaceChildren();
    const nl = nextLevel(lv.id);
    const opened = chapters.find((ch) => ch.unlockAfter === lv.id);
    const openedLevel = opened ? levelsInChapter(opened.id)[0] : undefined;
    const target = openedLevel ?? nl;
    proof = null;
    let close = () => {};
    close = openModal(h('div', { class: 'result-card success' },
      h('p', { class: 'kicker' }, ui.successTitle),
      soulResult(gained),
      h('h2', {}, `${text.name}: ${ui.verdict[verdict]}`),
      opened ? h('p', { class: 'chapter-unlocked' }, ui.chapterUnlocked(chapterTitles[opened.id])) : null,
      !nl && !opened ? h('p', { class: 'fine' }, ui.chapterEnd) : null,
      h('div', { class: 'row' },
        target ? h('button', { class: 'btn primary', onclick: () => { close(); go('level-' + target.id); } },
          opened ? ui.enterChapter(chapterTitles[opened.id]) : ui.nextLevel) : null,
        h('button', { class: target ? 'btn' : 'btn primary', onclick: () => { close(); go('contents'); } }, ui.contents)),
    ));
  }

  // ---------- 키보드 ----------
  const onKey = (e: KeyboardEvent) => {
    if (modalOpen) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (proof || mode === 'spar') {
      // 봇 대국: 내 차례이거나 끝난 뒤에만 기보를 넘긴다 (seek가 확인)
      const g = match;
      if (!g) return;
      if (e.key === 'ArrowLeft') seek(g.view - 1);
      else if (e.key === 'ArrowRight') seek(g.view + 1);
      else if (e.key === 'Home') seek(0);
      else if (e.key === 'End') seek(g.line.length - 1);
      return;
    }
    if (e.key === 'ArrowLeft') { tree.undo(); renderSolo(); }
    else if (e.key === 'ArrowRight') { tree.redo(); renderSolo(); }
    else if (e.key === 'Home') { tree.toStart(); renderSolo(); }
    else if (e.key === 'End') { while (tree.cursor.lastChild) tree.redo(); renderSolo(); }
  };
  window.addEventListener('keydown', onKey);

  enterStudy();
  if (!progress.hasSeenRules(lv.id)) showRules(true);

  return {
    el,
    dispose() {
      view.dispose?.();
      window.removeEventListener('keydown', onKey);
      timers.forEach(clearTimeout);
      // 증명 도중에 나가면 실패로 친다
      if (proof && match && !match.over) progress.fail(lv.id);
    },
  };
}
