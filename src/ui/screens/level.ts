// 레벨 화면: 규칙 카드 → [혼자 두기 | AI와 두기(연습)] → 답 고르기 → 증명 모드 → 클리어
//
// 증명 (완벽한 상대, 라플라스): 고른 쪽(선공 필승 / 후공 필승)으로 한 판을 이긴다.
// 무승부는 답으로 고를 수 없다. 보이는 레벨은 모두 어느 한쪽의 필승이다.
// 실패해도 답이 틀렸는지 수를 잘못 뒀는지는 알려 주지 않는다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { chooseMove } from '../../ai/tenacious';
import { sfx } from '../sfx';
import { music } from '../music';
import { PASS, effectOf, moveLabel, playMove } from '../../core/pass';
import { COMMENT_MAX, outcomeWithRepetition, HistoryTree, type HistoryNode } from '../../core/historyTree';
import { endMark, renderHistoryTree, resultRow } from '../historyTreeView';
import type { MoveEffect, Outcome, Player, Verdict } from '../../core/types';
import { roman } from '../contents/layout';
import { MENU_DIM, createConsole } from '../console/console';
import { createSides } from '../side/side';
import { createPlate } from '../side/plate';
import { createHeader, type Header } from '../side/header';
import { createSign, type SignWords } from '../side/sign';
import { createFlip } from '../flip';
import { ui } from '../../content/ko/ui';
import { getFamily } from '../../families/registry';
import type { LevelDef } from '../../levels/levels';
import { chapters, nextLevel } from '../../levels/levels';
import { endingDue } from '../../levels/ending';
import { chaptersOpenedBetween } from '../../levels/progression';
import { run } from '../../run/run';
import { relicOf, type RelicId } from '../../run/relics';
import { bookSession, placeHash, type RunPlace, type Session } from '../../run/session';
import { createQuit } from '../quitRun';
import { RUN_SLOTS } from '../../run/rules';
import { createRelicSlots, createShopBoard, type RelicUse } from '../shopConsole';
import { runUi } from '../../content/ko/run';
import type { Solution } from '../../solver/retrograde';
import { solve } from '../../solver/retrograde';
import { progress } from '../../store/progress';
import { MAX_RECORDS, RECORD_NAME_MAX, records, type SavedRecord } from '../../store/records';
import { createView } from '../../views/registry';
import { fill, h } from '../dom';
import ceilingPhoto from '../../assets/ceiling.webp';
import { createBathroom, type Bathroom } from '../bathroom';
import { createMirrorShop, type MirrorShop } from '../mirrorShop';
import {
  BLACKOUT, QUICK_BLACKOUT, blackOut, clearEyelids, enterClosedEyes, eyelidsRemaining, fallAsleep, leaveClosedEyes, wakeFromDream,
  walkAway,
} from '../eyelids';
import { createMachine, type Box } from '../machine/machine';
import { machineAmbience } from '../machine/ambience';
import { createRoomPhoto, type RoomPhoto } from '../roomPhoto';
import soulSprite from '../../assets/soul.svg?sprite';
import { soulBadge, soulNumber, truthBadge } from '../soul';
import { createCalculator } from '../calculator';
import { showTalk } from '../talk';
import { flagIcon, maskIcon } from '../sprite';
import arrowFirstSprite from '../../assets/arrow-first.svg?sprite';
import arrowBackSprite from '../../assets/arrow-back.svg?sprite';

// 레벨마다 한 번만 푼다. 무거운 계열이 생기면 Web Worker나 미리 계산한 결과표로 바꾼다.
const solutions = new Map<string, Solution>();

/** 내 수가 놓이고 톱니가 돌기 시작할 때까지(ms) */
const THINK_AFTER = 200;
/** 톱니가 돌지 않을 때(좁은 화면, 동작 줄이기, 수가 아주 많은 레벨) 상대가 기다리는 시간. 두 수가 한꺼번에 바뀌어 보이지 않게 한다 */
const AI_DELAY = 600;
/** 영혼이 0이 된 결과를 보여 주는 시간(ms). 그 뒤에 암전된다. 두 번째부터는 짧게 한다 */
const LOSS_HOLD = 2600, QUICK_LOSS_HOLD = 1600;
/** 천장 사진에서 전등의 가로 위치(0~1). 옆이 잘려도 전등이 남게 한다. */
const LAMP_X = 0.64;
/** 처음 깼을 때 눈을 다 뜬 뒤 천장만 보여 주는 시간(ms). 그 뒤에 혼잣말이 떠오른다 */
const FIRST_WAKE = 1000;
/** 혼잣말을 읽을 시간(ms). 그 뒤에 버튼이 떠오른다 */
const THOUGHT = 2000;
/** 수순 화살표 한 칸의 배율. 원본(높이 15)을 정수 배로 키운다 */
const ARROW_SCALE = 2;
/** 첫 레벨에서 규칙 카드를 띄우기 전에 판만 보여 주는 시간. 프롤로그에서 눈을 다 뜬 뒤부터 센다 */
const FIRST_LOOK = 1500;

const wide = () => matchMedia('(min-width: 1000px)').matches;
const sideWord = (p: Player) => (p === 0 ? ui.black : ui.white);
const sideFull = (p: Player) => (p === 0 ? ui.blackFull : ui.whiteFull);

function outcomeText(o: Outcome & { repetition?: boolean }): string {
  if ('winner' in o) return ui.win(sideWord(o.winner));
  return o.repetition ? ui.repetitionDraw : ui.draw;
}

type Mode = 'solo' | 'spar' | 'shop';
/** 탭의 차례 */
const TAB_AT = { solo: 0, spar: 1, shop: 2 } as const;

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
  /** 책갈피를 꽂은 국면 번호 */
  marks: Map<RelicId, number>;
  /** 다음 수에 기계의 응수를 먼저 본다(예고등, 신호 조각) */
  preview: boolean;
  /** 지금 자리에서 이길 수 있는가. 표시등이나 깜박이 전구로 본 것이고, 수가 놓이면 사라진다 */
  lamp: boolean | null;
}

/** 고를 수 있는 답 */
type Answer = Exclude<Verdict, 'DRAW'>;

interface Proof {
  /** 크랭크로 첫 수를 먼저 두는 동안은 아직 없다 */
  answer: Answer | null;
  /** 크랭크나 동전을 써서, 이겨도 처음 자리에서 누가 이기는지는 알 수 없다 */
  bent?: boolean;
}

const PLACE_SOUND_FAMILIES = new Set(['nmok', 'spacing', 'keyhole', 'brussels', 'polygon', 'domineering', 'staircase', 'cars', 'robots', 'photons', 'welter', 'branches', 'flips']);

/** session을 주면 런의 판이다. 없으면 문제집의 레벨이다 */
export function levelScreen(lv: LevelDef, session: Session = bookSession(lv)): Screen {
  if (!session.run) progress.setLast(lv.id);
  sfx.preload();
  // 돌을 놓거나 판 위의 말을 옮기는 계열만 착수 소리를 낸다. 돌을 덜어 내는 계열(돌 줍기·두 무더기·돌 던지기)은 내지 않는다.
  // 수순 이동(혼자 두기·대국 기보 넘기기)으로 국면이 바뀔 때도 같은 소리를 낸다.
  const placeSound = () => { if (PLACE_SOUND_FAMILIES.has(lv.family)) sfx.play('place'); };
  const fam = getFamily(lv.family);
  const { text } = session;
  const start = fam.init(lv.params);
  let sol = solutions.get(lv.id);
  if (!sol) { sol = solve(fam, start); solutions.set(lv.id, sol); }
  const solution = sol;
  // 차례를 넘기면 처음에 푼 범위를 벗어날 수 있다. 그때는 그 자리에서 다시 푼다
  const solutionsHere = [solution];
  const solutionOf = (s: unknown): Solution => {
    let found = solutionsHere.find((x) => x.knows(s));
    if (!found) solutionsHere.push(found = solve(fam, s));
    return found;
  };

  let tree = new HistoryTree(fam, start);
  const view = createView(lv.family, lv.params, session.run && run.current().scenery);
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
  let closingEyes = false; // 도전에 들어가거나 나오려고 화면이 검어지는 중
  let disposed = false;

  // ---------- 뼈대 ----------
  const levelNumber = session.number;
  /** 런의 판은 이름 없이 번호만 제목 글꼴로 적는다 */
  const heading = () => (session.run ? h('h1', { class: 'number-only' }, levelNumber) : h('h1', {}, levelNumber, '. ', h('span', { class: 'name' }, text.name)));
  const runhead = h('div', { class: 'runhead' },
    h('span', { class: 'it' }, ui.title),
    h('span', {}, `${levelNumber} / ${session.count}`));
  /** 레벨에서 나가는 곳. 런이면 판을 고르는 층 화면으로 간다 */
  const exit = session.run ? { hash: 'run', label: runUi.toFloor } : { hash: 'contents', label: ui.contents };
  const backBtn = h('button', { class: 'link', onclick: () => go(exit.hash) }, '← ' + exit.label);
  const rulesBtn = h('button', { class: 'link', onclick: () => showRules(false) }, ui.rules);
  const lead = h('p', { class: 'lead' });
  const tabs = h('div', { class: 'segmented tabs', role: 'tablist' });
  const status = h('figcaption', { class: 'status', 'aria-live': 'polite' });
  const controls = h('div', { class: 'controls' }); // 혼자 두기: 초기화 · 저장 · 불러오기 (수순 위)
  const actions = h('div', { class: 'actions' }); // 새 게임 · 기권
  const movesList = h('div', { class: 'mlist' });
  const moveNav = h('nav', { class: 'move-nav', 'aria-label': ui.moveNavigation });
  const movesEl = h('div', { class: 'moves', role: 'region', 'aria-label': ui.moves },
    h('div', { class: 'moves-head' }, controls, actions, lead),
    h('div', { class: 'tape' }, movesList), moveNav);
  const footer = h('div', { class: 'footer' });
  const overlay = h('div', { class: 'overlay-root' });

  // 데스크톱(넓은 화면): 상단 바 / [왼쪽: 규칙 | 가운데: 종이 한 장(판) | 오른쪽: 수순·정답 선택]
  // 모바일(좁은 화면): 한 열로 쌓이고, 상단 바·규칙 패널은 숨겨진다.
  // 나중에 분기 트리, 주석, 기보 분석은 오른쪽 패널에 붙인다.
  const rulesPanel = h('section', { class: 'panel rules-panel', 'aria-label': ui.rules },
    h('ol', { class: 'rules' }, ...text.rules.map((r) => h('li', {}, r))));

  const soulLine = h('div', { class: 'soul-line' });
  let header: Header | null = null;
  const soulLabel = (n: number) => ui.soul(soulNumber(n));
  // 진리는 영혼 왼쪽에 둔다. 줄이 오른쪽에 붙어 있어 진리가 두 자리가 되어도 영혼은 움직이지 않는다.
  // 처음 깨기 전에는 보이지 않는다.
  function renderSoul() {
    const n = session.soul(), t = session.truth();
    // 변화량을 따로 띄우지 않고, 바뀐 값으로 숫자 바퀴를 바로 돌린다.
    header?.count(t, n);
    soulLine.replaceChildren(
      truthBadge(t, { label: ui.truth(t) }),
      soulBadge(n, { label: soulLabel(n) }));
  }

  // 메뉴: 넓은 화면에서 Esc를 누르거나 'Menu'를 누르면 판과 글이 사라지고 기계 위에 메뉴만 뜬다.
  const menu = createConsole({
    from: 'top', label: ui.menu, dim: MENU_DIM, onCancel: () => closeMenu(),
    keys: h('nav', { class: 'topbar-nav' },
      h('button', { type: 'button', onclick: () => closeMenu() }, ui.resume),
      h('button', { type: 'button', onclick: () => go(exit.hash) }, exit.label),
      h('button', { type: 'button', onclick: () => go('options') }, ui.options),
      session.run ? h('button', { type: 'button', onclick: () => menu.close(() => quit!.open()) }, runUi.quit) : null,
      h('button', { class: 'pause-home', type: 'button', onclick: () => go('') }, ui.home)),
  });
  const menuButton = h('button', { class: 'link menu-button', type: 'button', 'data-popup-sound': true, onclick: () => openMenu() }, h('span', {}, ui.menuButton));
  // 런에서는 제목 쇠판에 Menu, 왼쪽 아래에 물건 칸, 셋째 탭에 상점이 있다. 포기는 Menu 안에 있다
  const quit = session.run ? createQuit() : null;
  const boughtOrSold = () => { relicSlots?.draw(); shop?.draw(); renderSoul(); if (mode === 'spar' && !match) renderSparPicker(false); };
  const shop = session.run ? createShopBoard(() => boughtOrSold(), (): number => flip?.remaining() ?? 0) : null;
  const relicSlots = session.run ? createRelicSlots(RUN_SLOTS, { canOpen: () => canOpenMenu(!!proof && !!match && !match.over), canDrop: () => !proof, use: (id) => relicUse(id), changed: boughtOrSold }) : null;
  const levelTitle = h('header', { class: 'level-title' },
    session.run ? menuButton : heading()); // 런에서는 레벨 번호를 적지 않는다

  // 판이 놓이는 밝은 자리. 어느 레벨이든 같은 곳, 같은 크기다
  const sheet = h('div', { class: 'sheet-area', 'aria-hidden': 'true' });
  const el = h('div', { class: `screen level-screen${lv.calculator ? ' with-calculator' : ''}` },
    runhead,
    h('nav', { class: 'topnav' }, backBtn, rulesBtn),
    h('div', { class: 'layout' },
      h('aside', { class: 'col-left' },
        levelTitle,
        rulesPanel,
        relicSlots ? relicSlots.el : menuButton,
      ),
      h('main', { class: 'stage' },
        h('div', { class: 'paper' },
          h('div', { class: 'level-head' },
            heading()),
          soulLine,
          tabs,
          h('figure', { class: `board-fig${lv.calculator ? ' with-calculator' : ''}` },
            sheet,
            h('div', { class: 'board-wrap' }, view.el), shop?.el ?? null, status,
            lv.calculator ? createCalculator() : null),
        ),
      ),
      h('aside', { class: 'col-right' },
        movesEl,
        footer,
      ),
    ),
    overlay,
    menu.el,
    quit?.el ?? null, relicSlots?.box.el ?? null,
  );

  // ---------- 배경의 기계 ----------
  const machine = matchMedia('(min-width: 1000px)').matches ? createMachine() : null;
  const ambience = machine ? machineAmbience() : null;
  if (machine) { el.classList.add('on-machine'); el.prepend(machine.el); el.querySelector('.paper')!.append(machine.shade); }
  // 탭과 진리·영혼은 판 위에 와이어로 매단 쇠판에 있다. 글과 버튼은 그대로 있고 그 자리에 그림이 보인다
  if (machine) { header = createHeader(machine, tabs, !!shop); soulLine.before(header.el); }
  // 양옆의 종이와 쇠. 판보다 위, 글보다 아래에 놓인다
  const sides = machine ? createSides({
    title: levelTitle, rules: rulesPanel, menu: menuButton, slots: relicSlots ? { el: relicSlots.el, keys: relicSlots.slots } : undefined,
    head: movesEl.querySelector<HTMLElement>('.moves-head')!, tape: movesEl.querySelector<HTMLElement>('.tape')!, list: movesList, nav: moveNav, footer,
  }) : null;
  if (sides) el.querySelector('.layout')!.after(sides.el);
  // 차례와 승패는 판 밑에 박은 쇠판의 창에 적는다. 좁은 화면에서는 글만 둔다
  const sign = machine ? createSign() : null;
  if (sign) status.append(...sign.nodes);
  function setStatus(node: HTMLElement | null, words?: SignWords) { if (sign) sign.show(node, words); else fill(status, node); }
  /** 수순이 통째로 바뀌는 일은 이 안에서 한다. 앞 테이프가 말려 들어가고 새 테이프가 나온다 */
  const swapTape = (change: () => void) => { if (sides) sides.swap(change); else change(); };
  // 모든 판은 철판에 올라앉아 있다. 그림이 따로 없는 판은 철판에 밝은 칠을 한다
  const figure = el.querySelector<HTMLElement>('.board-fig')!;
  const plate = machine ? createPlate(sheet, !view.photo) : null;
  if (plate) sheet.after(plate.el);
  const flip = plate ? createFlip(figure, plate, () => sfx.play('flip')) : null;
  /** 연구와 연습 대국을 오간다. 탭의 톱니가 돌고, 테이프가 갈리고, 철판이 뒤집혀 뒷면의 판이 나온다 */
  let crank: 0 | 1 = 0; // 지금 보이는 철판의 면
  function switchMode(next: Mode) {
    // 뒤집히는 중에 셋째 탭을 누르면 다 뒤집힌 다음에 넘어간다
    const wait = flip?.remaining() ?? 0;
    if (session.run && wait > 0) { later(() => { if (!proof && mode !== next) switchMode(next); }, wait + 60); return; }
    if (next !== mode) crank = crank ? 0 : 1;
    mode = next;
    const side = crank;
    machine?.setTab(side, true, TAB_AT[mode]); header?.tab(TAB_AT[mode]);
    const change = () => swapTape(enterStudy);
    const both = () => { if (flip) flip.turn(change, side); else change(); };
    if (sides) sides.exchange(both); else both();
  }
  let relightRequest = 0;
  const around = (nodes: Iterable<Element>, pad: number): Box | null => {
    const rects = [...nodes].map((n) => n.getBoundingClientRect()).filter((r) => r.width && r.height);
    return rects.length ? {
      left: Math.min(...rects.map((r) => r.left)) - pad, top: Math.min(...rects.map((r) => r.top)) - pad,
      right: Math.max(...rects.map((r) => r.right)) + pad, bottom: Math.max(...rects.map((r) => r.bottom)) + pad,
    } : null;
  };
  /** 빛과 글의 자리를 다시 놓는다. 자리가 정해진 다음 프레임에 잰다 */
  function relight() {
    if (!machine || relightRequest || disposed) return;
    relightRequest = requestAnimationFrame(() => {
      relightRequest = 0;
      if (disposed) return;
      if (!plate || !sheet.getClientRects().length) return;
      const talking = getComputedStyle(status).visibility !== 'hidden';
      machine.light({ board: plate.area(), covers: (tab) => flip?.follow(tab) ?? null, words: talking && sign ? around([sign.plate], 0) : null });
    });
  }
  const sizes = new ResizeObserver(relight);
  const words = new MutationObserver(relight);
  if (machine) {
    sizes.observe(sheet); sizes.observe(view.el); sizes.observe(status);
    words.observe(status, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', relight);
  }

  const canOpenMenu = (inProof = false): boolean => !((proof && !inProof) || menu.isOpen || quit?.isOpen || relicSlots?.box.isOpen || modalOpen || wakeEl || closingEyes) && matchMedia('(min-width: 1000px)').matches;
  function openMenu() {
    if (!canOpenMenu()) return;
    closeTreeMenu();
    menu.open();
  }
  function closeMenu() { menu.close(); }

  /** 수 번호 칸 폭을 가장 긴 번호(예: "112.")에 맞춘다. 100수가 넘으면 번호가 수와 겹치지 않게 */
  function fitMoveNumbers() {
    let n = 3;
    for (const el of movesList.querySelectorAll('.mnum')) n = Math.max(n, (el.textContent ?? '').length);
    movesList.style.setProperty('--mnum-ch', String(n));
  }

  /** 수순을 한 줄에 두 수씩 (선공, 후공) 적고, 승부가 났으면 끝에 결과를 적는다 */
  function renderMoves(items: { label: string; cur: boolean; ghost?: boolean; onclick?: () => void }[], o: Outcome | null) {
    const rows: HTMLElement[] = [];
    for (let i = 0; i < items.length; i += 2) {
      const cell = (it?: typeof items[number]) => !it ? h('span', { class: 'chip empty' })
        : it.onclick
          ? h('button', { class: `chip${it.ghost ? ' ghost' : ''}${it.cur ? ' cur' : ''}`, onclick: it.onclick }, it.label)
          : h('span', { class: `chip static${it.cur ? ' cur' : ''}` }, it.label);
      rows.push(h('span', { class: 'mpair' }, h('span', { class: 'mnum' }, `${i / 2 + 1}.`), cell(items[i]), cell(items[i + 1])));
    }
    const result = resultRow(o);
    if (result) rows.push(result);
    movesList.classList.remove('tree');
    closeTreeMenu();
    movesList.replaceChildren(...rows);
    fitMoveNumbers();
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

  function showRules(first: boolean, onClose = () => {}) {
    let close = () => {};
    close = openModal(h('div', { class: 'rule-card' },
      session.run ? h('h2', { class: 'number-only' }, levelNumber) : h('h2', {}, `${levelNumber}. ${text.name}`),
      h('ol', { class: 'rules' }, ...text.rules.map((r) => h('li', {}, r))),
      h('button', { class: 'btn primary wide', onclick: () => { close(); onClose(); } },
        first ? ui.startResearch : ui.ok),
    ), { dismissible: !first });
    progress.markRulesSeen(session.rulesId);
  }

  // ---------- 탭 ----------
  function renderTabs() {
    const tab = (m: Mode, label: string) => h('button', {
      class: mode === m ? 'on' : '', role: 'tab', 'aria-selected': String(mode === m),
      onclick: () => { if (mode === m) enterStudy(); else switchMode(m); },
    }, label);
    // 도전 중에는 둘째 칸에 도전만 남기고 표시기가 그 칸을 가리킨다. 연구로 넘어가 수를 시험할 수 없다
    if (proof) {
      tabs.replaceChildren(...['', ui.submit, ...(shop ? [''] : [])].map((text) => h('button', { role: 'tab', disabled: true, 'aria-selected': String(!!text), 'aria-hidden': text ? undefined : 'true' }, text)));
      return;
    }
    tabs.replaceChildren(tab('solo', ui.modeSolo), tab('spar', ui.modeSpar), ...(shop ? [tab('shop', runUi.shop)] : []));
  }

  /** 연구 화면(혼자 두기 또는 연습 대국)으로 */
  function enterStudy() {
    proof = null; peek = null;
    menuButton.disabled = false;
    el.classList.remove('proving');
    header?.hide(false);
    machine?.setTab(crank, false, TAB_AT[mode]); header?.tab(TAB_AT[mode]);
    figure.classList.toggle('shopping', mode === 'shop');
    relight();
    backBtn.style.visibility = '';
    tabs.style.visibility = '';
    renderSoul();
    renderTabs();
    footer.replaceChildren(h('button', { class: 'btn primary wide', 'data-popup-sound': true, onclick: showAnswerSheet }, ui.submit));
    if (mode === 'solo') {
      match = null;
      lead.textContent = ui.leadSolo;
      renderSolo();
    } else if (mode === 'shop') {
      match = null; lead.textContent = '';
      setStatus(h('span', {}), runUi.shopSign);
      const none = () => {};
      renderNavigation({ canBack: false, canFwd: false, first: none, back: none, fwd: none, last: none });
      controls.replaceChildren(...blankKeys());
      actions.replaceChildren(); renderMoves([], null);
      shop!.open();
    } else {
      match = spar;
      if (!spar) { renderSparPicker(); return; }
      renderMatch(false);
      later(maybeAi, flip?.remaining() ?? 0); // 철판이 다 뒤집힌 다음에 둔다
    }
  }

  // ---------- 혼자 두기 ----------
  /** 수순 이동(버튼·키·수순표 클릭·옆 분기). 보이는 국면이 바뀌었으면 수를 둘 때와 같은 소리를 낸다. */
  function navSolo(act: () => void) {
    const before = tree.cursor;
    act();
    if (tree.cursor !== before) placeSound();
    renderSolo();
  }

  function renderSolo(animate = false) {
    const node = tree.cursor;
    const o = tree.outcome();
    const turn = fam.toMove(node.state) as Player;
    setStatus(o
      ? h('span', { class: 'result' }, outcomeText(o))
      : h('span', {}, ui.turn(sideWord(turn))),
      o ? 'winner' in o ? [sideWord(o.winner), '승리'] : undefined : [sideWord(turn), '차례']);
    view.update(node.state, {
      interactive: !o,
      onMove: (m) => { tree.play(m); placeSound(); renderSolo(true); },
      effect: node.effect,
      animate,
    });
    const atRoot = !node.parent;
    renderNavigation({
      canBack: !atRoot, canFwd: !!node.lastChild,
      first: () => navSolo(() => tree.toStart()),
      back: () => navSolo(() => tree.undo()),
      fwd: () => navSolo(() => tree.redo()),
      last: () => navSolo(() => { while (tree.cursor.lastChild) tree.redo(); }),
    });
    controls.replaceChildren(...recordKeys(!tree.root.children.length));
    actions.replaceChildren();
    renderTree();
  }

  // ---------- 기보 저장 · 불러오기 (혼자 두기) ----------
  const stamp = (t: number) => {
    const d = new Date(t);
    const p2 = (n: number) => String(n).padStart(2, '0');
    return `${p2(d.getMonth() + 1)}.${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  };

  /** 저장 결과를 잠시 안내 줄에 띄운다 */
  function notice(text: string) {
    lead.textContent = text;
    later(() => { if (!proof && mode === 'solo' && lead.textContent === text) lead.textContent = ui.leadSolo; }, 2500);
  }

  function showSave() {
    let close = () => {};
    const saved = records.list(lv.id);
    const fallback = `${session.run ? levelNumber : text.name} ${stamp(Date.now())}`;
    const input = h('input', {
      class: 'record-name', type: 'text', maxlength: RECORD_NAME_MAX, autocomplete: 'off',
      value: fallback, 'aria-label': ui.recordName,
    });
    const error = h('p', { class: 'record-error', role: 'alert' });
    const done = (r: ReturnType<typeof records.save>) => {
      if (r.ok) { close(); notice(ui.saved(r.entry.name)); return; }
      error.textContent = r.reason === 'full' ? ui.recordsFull(MAX_RECORDS) : ui.storageError;
    };
    const record = () => tree.toRecord(lv.params);
    const full = saved.length >= MAX_RECORDS;
    const form = h('form', { class: 'record-form' }, input,
      h('button', { class: 'btn primary', type: 'submit', disabled: full }, ui.saveNew));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      done(records.save(lv.id, input.value, record(), tree.size(), fallback));
    });
    if (full) error.textContent = ui.recordsFull(MAX_RECORDS);
    // 방금 누른 버튼의 창이라 제목은 보이지 않게 두고 화면 읽기용 이름만 붙인다
    close = openModal(h('div', { class: 'record-card', 'aria-label': ui.saveTitle },
      form,
      error,
      saved.length ? h('div', { class: 'record-list' },
        ...saved.map((r) => recordRow(r, h('button', {
          class: 'link', type: 'button',
          // 이름 칸에 있는 이름으로 덮어쓴다 (비워 두면 원래 이름)
          onclick: () => done(records.overwrite(lv.id, r.id, record(), tree.size(), input.value)),
        }, ui.overwrite))),
      ) : null,
      h('button', { class: 'btn wide', type: 'button', onclick: () => close() }, ui.cancel),
    ), { dismissible: true });
    input.focus();
    input.select();
  }

  function recordRow(r: SavedRecord, ...buttons: HTMLElement[]): HTMLElement {
    return h('div', { class: 'record-row' },
      h('span', { class: 'record-name-text' }, r.name),
      h('span', { class: 'record-buttons' }, ...buttons));
  }

  function showLoad() {
    let close = () => {};
    const body = h('div', { class: 'record-list' });
    const refresh = () => {
      const saved = records.list(lv.id);
      body.replaceChildren(...(saved.length ? saved.map((r) => {
        const del = h('button', {
          class: 'link', type: 'button', onclick: () => { records.remove(lv.id, r.id); refresh(); },
        }, ui.removeRecord);
        return recordRow(r,
          h('button', { class: 'link', type: 'button', onclick: () => { close(); loadRecord(r); } }, ui.loadRecord),
          del);
      }) : [h('p', { class: 'record-sub' }, ui.noRecords)]));
    };
    refresh();
    // 방금 누른 버튼의 창이라 제목은 보이지 않게 두고 화면 읽기용 이름만 붙인다
    close = openModal(h('div', { class: 'record-card', 'aria-label': ui.loadTitle },
      body,
      h('button', { class: 'btn wide', type: 'button', onclick: () => close() }, ui.cancel),
    ), { dismissible: true });
  }

  function loadRecord(r: SavedRecord) {
    const loaded = HistoryTree.fromRecord(fam, start, r.record);
    if (!loaded) { notice(ui.loadFailed); return; }
    swapTape(() => { tree = loaded.tree; renderSolo(); });
    notice(loaded.dropped ? ui.droppedMoves(loaded.dropped) : ui.loaded(r.name));
  }

  /** 혼자 두기 수순: 분기까지 트리로 */
  function renderTree() {
    closeTreeMenu();
    movesList.classList.add('tree');
    // 쓰던 수가 지워졌으면 입력을 그만둔다
    if (commenting && !tree.path(commenting).every((x) => !x.parent || x.parent.children.includes(x))) commenting = null;
    const editor = commenting ? commentEditor(commenting) : null;
    movesList.replaceChildren(...renderHistoryTree(fam, tree, (n) => navSolo(() => tree.goTo(n)), openTreeMenu,
      editor && commenting ? { node: commenting, el: editor } : undefined));
    fitMoveNumbers();
    if (editor) {
      const input = editor.querySelector('textarea')!;
      input.focus({ preventScroll: true });
      input.setSelectionRange(input.value.length, input.value.length);
      fitHeight(input);
      editor.scrollIntoView({ block: 'nearest' });
    }
    // 현재 수가 보이게: 오른쪽 칸 목록 안에서만 스크롤한다 (모바일은 페이지를 움직이지 않음)
    const cur = movesList.querySelector<HTMLElement>('.chip.cur');
    if (cur && movesList.scrollHeight > movesList.clientHeight) {
      // 바로 아래에 결과 줄이 있으면 그 줄까지 보이게
      const below = cur.closest('.mpair')?.nextElementSibling;
      const r = (below?.matches('.mresult') ? below : cur).getBoundingClientRect();
      const box = movesList.getBoundingClientRect();
      if (r.top < box.top) movesList.scrollTop -= box.top - r.top + 8;
      else if (r.bottom > box.bottom) movesList.scrollTop += r.bottom - box.bottom + 8;
    }
  }

  // 수를 우클릭하면 마우스 자리에 칸을 띄운다.
  // 위로 올리기: 그 수가 속한 가지를 바로 위 수순과 맞바꾼다 (주 수순이면 없음). 삭제: 그 수와 뒤 수순을 지운다.
  let treeMenu: HTMLElement | null = null;
  const onMenuOutside = (e: Event) => { if (treeMenu && !treeMenu.contains(e.target as Node)) closeTreeMenu(); };
  function closeTreeMenu() {
    if (!treeMenu) return;
    treeMenu.remove();
    treeMenu = null;
    window.removeEventListener('pointerdown', onMenuOutside, true);
    window.removeEventListener('blur', closeTreeMenu);
    window.removeEventListener('resize', closeTreeMenu);
    movesList.removeEventListener('scroll', closeTreeMenu);
  }
  function openTreeMenu(n: HistoryNode, x: number, y: number) {
    closeTreeMenu();
    const item = (label: string, act: () => void) =>
      h('button', { type: 'button', role: 'menuitem', onclick: () => { closeTreeMenu(); act(); renderSolo(); } }, label);
    treeMenu = h('div', { class: 'tree-menu', role: 'menu' },
      // 주석
      item(n.comment ? ui.editComment : ui.addComment, () => editComment(n)),
      n.comment ? item(ui.deleteComment, () => tree.setComment(n, '')) : null,
      h('hr', { class: 'tree-menu-sep' }),
      // 가지
      tree.variationStart(n) ? item(ui.promoteBranch, () => tree.promote(n)) : null,
      item(ui.deleteBranch, () => tree.remove(n)));
    document.body.append(treeMenu);
    // 화면 밖으로 나가지 않게
    const r = treeMenu.getBoundingClientRect();
    treeMenu.style.left = `${Math.max(0, Math.min(x, window.innerWidth - r.width - 4))}px`;
    treeMenu.style.top = `${Math.max(0, Math.min(y, window.innerHeight - r.height - 4))}px`;
    window.addEventListener('pointerdown', onMenuOutside, true);
    window.addEventListener('blur', closeTreeMenu);
    window.addEventListener('resize', closeTreeMenu);
    movesList.addEventListener('scroll', closeTreeMenu);
    (treeMenu.firstElementChild as HTMLElement).focus({ preventScroll: true });
  }

  /** 사용자가 그린 화살표. 맨 처음·이전 수 그림을 좌우반전해 다음 수·맨 끝으로 쓴다. */
  // ---------- 주석: 수 아래 주석 자리에서 바로 쓴다 ----------
  /** 주석을 쓰는 중인 수 */
  let commenting: HistoryNode | null = null;

  function editComment(n: HistoryNode) { commenting = n; }

  const fitHeight = (t: HTMLTextAreaElement) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; };

  /**
   * 입력칸 아래 저장·취소 버튼. 단축키로 Enter 저장, Shift+Enter 줄바꿈, Esc 취소.
   * 다른 곳을 누르면(포커스가 이 칸 밖으로 빠지면) 저장한다.
   * 비워서 저장하면 주석을 지운다.
   */
  function commentEditor(n: HistoryNode): HTMLElement {
    const input = h('textarea', {
      class: 'mnote-input', rows: 1, maxlength: COMMENT_MAX, 'aria-label': ui.commentLabel,
    });
    // 버튼을 눌러도 입력칸 포커스가 빠지지 않게 (빠지면 바로 저장되어 버린다)
    const button = (label: string, primary: boolean, act: () => void) => {
      const b = h('button', { class: primary ? 'btn small primary' : 'btn small', type: 'button', onclick: act }, label);
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      return b;
    };
    const box = h('div', { class: 'mnote-edit' }, input,
      h('div', { class: 'mnote-buttons' },
        button(ui.saveComment, true, () => finish(true, true)),
        button(ui.cancel, false, () => finish(false, true))));
    input.value = n.comment ?? '';
    let done = false;
    const finish = (save: boolean, rerender: boolean) => {
      if (done) return;
      done = true;
      if (save) tree.setComment(n, input.value);
      commenting = null;
      if (rerender) { renderSolo(); return; }
      // 다른 수·버튼을 누르다 포커스가 빠진 경우: 지금 목록을 다시 그리면 칸이 줄어 누르던 것이 밀려난다.
      // 그 클릭이 끝난 뒤(손을 뗀 뒤, 또는 키보드로 빠졌으면 잠시 뒤)에 다시 그린다.
      let drawn = false;
      const redraw = () => {
        if (drawn) return;
        drawn = true;
        window.removeEventListener('pointerup', afterUp, true);
        if (!proof && mode === 'solo' && !commenting) renderSolo();
      };
      const afterUp = () => window.setTimeout(redraw, 0);
      window.addEventListener('pointerup', afterUp, true);
      later(redraw, 600);
    };
    input.addEventListener('input', () => fitHeight(input));
    input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finish(true, true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false, true); }
    });
    // 저장·취소 버튼으로 옮겨 가는 포커스(Tab)는 빠진 것으로 치지 않는다
    box.addEventListener('focusout', (e) => {
      if (!box.contains((e as FocusEvent).relatedTarget as Node | null)) finish(true, false);
    });
    return box;
  }

  /** 왼쪽은 새 게임, 오른쪽 긴 구멍에는 연구로 가져가기 하나를 둔다 */
  function sparKeys(over: (() => void) | null): HTMLElement[] {
    return [
      h('button', { class: 'link', type: 'button', 'data-popup-sound': true, onclick: newSpar }, h('span', {}, ui.sparNew)),
      h('div', { class: 'key-slot' },
        h('button', { class: 'link', type: 'button', disabled: !over, onclick: () => over?.() }, h('span', {}, ui.importToStudy))),
    ];
  }
  /** 쓸 단추가 없는 상점과 도전에서는 구멍 둘을 빈 단추로 막아 둔다 */
  function blankKeys(): HTMLElement[] {
    const blank = () => h('button', { class: 'link', type: 'button', disabled: true, 'aria-hidden': 'true' }, h('span', {}));
    return [blank(), h('div', { class: 'key-slot' }, blank())];
  }
  /** 초기화 · 저장 · 불러오기 */
  function recordKeys(empty: boolean): HTMLElement[] {
    const key = (text: string, disabled: boolean, onclick: () => void) => h('button', { class: 'link', type: 'button', disabled, onclick }, h('span', {}, text));
    return [
      key(ui.resetMoves, empty, () => swapTape(() => { tree.reset(); renderSolo(); })),
      h('div', { class: 'key-slot' }, key(ui.saveRecord, empty, showSave), key(ui.loadRecord, false, showLoad)),
    ];
  }

  function arrowButton(sprite: typeof arrowBackSprite, flip: boolean, disabled: boolean, label: string, onclick: () => void) {
    return h('button', { class: flip ? 'arrow-btn flip' : 'arrow-btn', type: 'button', disabled, 'aria-label': label, onclick },
      maskIcon(sprite, sprite.width * ARROW_SCALE, 'arrow-icon'));
  }

  /** 맨 처음 / 이전 수 / 다음 수 / 맨 끝. 기록 조작(초기화·저장·불러오기)은 혼자 두기에서만 따로 채운다. */
  function renderNavigation(nav: { canBack: boolean; canFwd: boolean; first: () => void; back: () => void; fwd: () => void; last: () => void }) {
    controls.replaceChildren();
    moveNav.replaceChildren(
      arrowButton(arrowFirstSprite, false, !nav.canBack, ui.toFirst, nav.first),
      arrowButton(arrowBackSprite, false, !nav.canBack, ui.undo, nav.back),
      arrowButton(arrowBackSprite, true, !nav.canFwd, ui.redo, nav.fwd),
      arrowButton(arrowFirstSprite, true, !nav.canFwd, ui.toLast, nav.last),
    );
  }

  // ---------- AI와 두는 한 판 (연습, 증명 공용) ----------
  function newMatch(side: Player, onEnd: (o: Outcome) => void): Match {
    return { side, line: [start], moves: [], effect: null, busy: false, over: false, onEnd, view: 0, marks: new Map(), preview: false, lamp: null };
  }

  /** 시작 버튼: 누르는 순간 영혼 1을 내므로 값을 버튼에 붙인다. 아이콘은 글자색을 따른다. */
  function startButton(side: Player, enabled: boolean): HTMLElement {
    const cost = session.freeSpar ? null : soulBadge(session.sparCost(), { label: ui.sparCost(session.sparCost()) });
    cost?.classList.add('btn-cost');
    return h('button', { class: 'btn', type: 'button', disabled: !enabled, onclick: () => startSpar(side) }, ui.sparStart(sideWord(side)), cost);
  }

  // ---------- 안내 글 ----------
  let closeTalk: (() => void) | null = null;
  function showIntro() {
    closeTalk?.();
    closeTalk = showTalk(el, session.intro.lines, () => { closeTalk = null; }, {
      soul: soulLine, solo: tabs.children[0], spar: tabs.children[1], challenge: footer.querySelector('button'),
    }, el.querySelector('.paper') ?? undefined);
  }

  // ---------- 잠에서 깸 ----------
  let wakeEl: HTMLElement | null = null;
  let bathroom: Bathroom | MirrorShop | null = null;
  let ceiling: RoomPhoto | null = null; // 지면 깨는 도전에 들어갈 때 미리 그려 둔다
  /**
   * 도전 실패로 영혼이 0 이하가 되게 됐다. 패배와 영혼이 0이 되는 것을 보여 준 뒤, 암전되며 음악이 줄고, 눈을 뜨면 방이다.
   * 영혼은 wakeSoon에서 이미 0이 되었다(from은 그 전의 값). 깨어난 것도 꿈이라, 다시 잠들면 잃은 채로 연구 화면으로 돌아간다.
   */
  function loseSoul(from: number) {
    actions.replaceChildren();
    proof = null;
    sfx.play('result');
    renderSoul(); // 가려진 동안 바꿔 두어, 돌아왔을 때는 이미 0이다
    const again = progress.hasSeenTalk('wake');
    const close = openModal(h('div', { class: 'result-card', role: 'status' },
      h('h2', { class: 'result-title' }, ui.failTitle),
      h('p', { class: 'center' }, soulBadge(0, {
        label: from ? ui.soulChange(soulNumber(from), soulNumber(0)) : soulLabel(0), from, size: 57,
      }))));
    ceiling ??= createRoomPhoto(ceilingPhoto, LAMP_X);
    later(() => {
      ambience?.setAwake(true);
      music.setDroneOnly(true, (again ? QUICK_BLACKOUT : BLACKOUT) / 1000);
      let show = () => {};
      throughDark(wakeFromDream(again), () => { close(); show = wakeUp(again); }, () => {
        // 처음에는 천장을 볼 시간을 두고, 다음부터는 바로 다시 잠들 수 있게 한다
        if (again) show();
        else { progress.markTalkSeen('wake'); later(show, FIRST_WAKE); }
      });
    }, again ? QUICK_LOSS_HOLD : LOSS_HOLD);
  }
  /** 암전 속에서 방으로 바꾼다. 돌려준 함수를 부르면 고를 것 두 가지가 떠오른다. 처음 깼을 때만 그 앞에 혼잣말이 나온다. */
  function wakeUp(quick: boolean): () => void {
    const again = h('button', { class: 'btn', type: 'button', disabled: true }, ui.sleepAgain);
    const toBathroom = h('button', { class: 'btn', type: 'button', disabled: true }, ui.goToBathroom);
    ceiling ??= createRoomPhoto(ceilingPhoto, LAMP_X);
    let thought = quick ? null : h('p', { class: 'wake-thought', role: 'status' }, ui.seemsAwake);
    const choices = h('div', { class: 'wake-choices' }, again, toBathroom);
    const menu = h('div', { class: 'wake-menu' }, thought, choices);
    const bed = ceiling;
    const screenEl = h('div', { class: quick ? 'wake quick' : 'wake', role: 'dialog', 'aria-label': ui.seemsAwake }, bed.el, menu);
    const freeze = () => { again.disabled = toBathroom.disabled = true; };
    const backToDream = () => {
      screenEl.remove();
      wakeEl = null;
      dropCeiling();
      ambience?.setAwake(false);
      music.setDroneOnly(false);
      // 런이 끝났다. 다시 잠들면 새 판으로 첫 층부터 시작한다
      if (session.run) go('run'); else enterStudy();
    };
    again.addEventListener('click', () => { freeze(); throughDark(fallAsleep, backToDream); });
    toBathroom.addEventListener('click', () => {
      freeze();
      throughDark(walkAway, enterBathroom, () => later(offerMirror, FIRST_WAKE));
    });
    const look = h('button', { class: 'btn', type: 'button', disabled: true }, ui.lookInMirror);
    const toBed = h('button', { class: 'btn', type: 'button', disabled: true }, ui.backToBed);
    const mirrorMenu = h('div', { class: 'wake-menu' }, h('div', { class: 'wake-choices' }, look, toBed));
    function enterBathroom() {
      bathroom = session.run ? createMirrorShop((s, left, top) => { for (const [name, value] of [['--s', s], ['--left', `${left}px`], ['--top', `${top}px`]] as const) screenEl.style.setProperty(name, String(value)); }) : createBathroom(session.truth());
      mirrorMenu.classList.remove('under-mirror');
      mirrorMenu.replaceChildren(h('div', { class: 'wake-choices' }, look, toBed));
      thought?.remove();
      thought = null;
      screenEl.classList.remove('shown');
      screenEl.replaceChildren(bathroom.el, mirrorMenu);
    }
    function offerMirror() {
      screenEl.classList.add('shown');
      look.disabled = toBed.disabled = false;
      look.focus({ preventScroll: true });
    }
    // 진리만큼 눈이 뜬다. 아직 꿈속이었으므로 다시 잠드는 것과 같은 곳으로 돌아간다.
    look.addEventListener('click', () => {
      look.disabled = toBed.disabled = true;
      screenEl.classList.remove('shown');
      const mirror = bathroom!;
      // 런: 거울이 상점이 된다. 다 고르면 침대로 돌아가 다시 잠든다
      if ('reroll' in mirror) {
        mirror.look(() => { screenEl.classList.add('shown'); toBed.disabled = false; });
        later(() => { mirrorMenu.classList.add('under-mirror'); mirrorMenu.replaceChildren(h('div', { class: 'wake-choices' }, mirror.reroll, toBed)); }, 600);
        return;
      }
      mirrorMenu.replaceChildren(h('div', { class: 'wake-choices' }, shutEyes));
      mirror.look(() => {
        screenEl.classList.add('shown');
        shutEyes.disabled = false;
        shutEyes.focus({ preventScroll: true });
      });
    });
    // 눈들이 모두 정면을 본 다음, 내 눈꺼풀과 함께 감긴다
    const shutEyes = h('button', { class: 'btn', type: 'button', disabled: true }, ui.shutEyes);
    shutEyes.addEventListener('click', () => {
      shutEyes.disabled = true;
      mirrorMenu.remove();
      const mirror = bathroom!;
      if ('face' in mirror) mirror.face(() => {
        throughDark(fallAsleep, backToDream);
        mirror.shut();
      });
    });
    toBed.addEventListener('click', () => {
      look.disabled = toBed.disabled = true;
      throughDark(walkAway, () => {
        bathroom?.dispose();
        bathroom = null;
        screenEl.replaceChildren(bed.el, menu);
      }, offerSleep);
    });
    function offerSleep() {
      const offer = () => {
        choices.classList.remove('waiting');
        again.disabled = toBathroom.disabled = false;
        again.focus({ preventScroll: true });
      };
      choices.classList.toggle('waiting', !!thought);
      screenEl.classList.add('shown');
      if (thought) later(offer, THOUGHT);
      else offer();
    }
    wakeEl = screenEl;
    (document.activeElement as HTMLElement | null)?.blur();
    el.append(screenEl);
    return offerSleep;
  }
  function dropCeiling() {
    ceiling?.dispose();
    ceiling = null;
    bathroom?.dispose();
    bathroom = null;
  }

  /** 연습 대국 진입: 선후공을 고르는 순간 영혼 1을 내고 시작한다. ask가 아니면 선후공을 묻지 않고 빈 판만 그린다 */
  function renderSparPicker(ask = true) {
    spar = null;
    match = null;
    const can = session.canSpar();
    // 영혼이 없으면 시작 버튼을 비활성화하고 이유를 적는다.
    lead.textContent = can ? '' : session.noSoulToSpar;
    renderSoul();
    view.update(start, { interactive: false, onMove: () => {}, effect: null, animate: false });
    const asks = wide();
    if (asks) lead.textContent = '';
    setStatus(asks ? null : h('span', { class: 'spar-pick' }, startButton(0, can), startButton(1, can)));
    const none = () => {};
    renderNavigation({ canBack: false, canFwd: false, first: none, back: none, fwd: none, last: none });
    actions.replaceChildren();
    if (asks) controls.replaceChildren(...sparKeys(null));
    renderMoves([], null);
    // 고르지 않고 닫으면 빈 판이 남고, 새 게임을 누르면 다시 묻는다
    if (asks && ask) askSparSide();
  }

  /** 새 게임: 두던 판은 고르는 순간에야 지운다 */
  function newSpar() { if (wide()) askSparSide(); else renderSparPicker(); }
  function askSparSide() {
    askSide({
      label: ui.modeSpar, name: ui.sparStart,
      cost: session.freeSpar ? undefined : { value: session.sparCost(), label: ui.sparCost(session.sparCost()), short: session.canSpar() ? null : session.noSoulToSpar },
      pick: (side, leave) => { swapTape(() => startSpar(side)); leave(); },
    });
  }

  function startSpar(side: Player) {
    if (!session.paySpar()) { renderSparPicker(); return; }
    run.startRound();
    // 끝나면 다시 그려서 '연구로 가져가기'를 띄운다
    spar = newMatch(side, (o) => {
      if ('winner' in o && o.winner === side) session.wonSpar?.();
      if (match === spar) renderMatch(false);
    });
    match = spar;
    renderMatch(false);
    maybeAi();
  }

  /** 끝난 연습 대국의 수순을 혼자 두기 트리에 분기로 넣고 혼자 두기로 간다 */
  /** 대국 수순을 연구로. 연구에 수순이 있으면 지우고 넣을지 먼저 묻는다 (아니오면 그대로) */
  function importToStudy(g: Match) {
    const go = () => {
      tree.reset();
      tree.importLine(g.moves);
      switchMode('solo');
    };
    if (!tree.size()) { go(); return; }
    let close = () => {};
    close = openModal(h('div', { class: 'record-card' },
      h('p', { class: 'confirm-text' }, ui.importOverwrite),
      h('div', { class: 'confirm-buttons' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => { close(); go(); } }, ui.yes),
        h('button', { class: 'btn', type: 'button', onclick: () => close() }, ui.no),
      ),
    ), { dismissible: true });
  }

  /** 기보를 넘겨 볼 수 있는가: 대국이 끝났거나, 라플라스가 생각 중이 아닌 내 차례 */
  function canReview(g: Match): boolean {
    if (g.over) return true;
    const latest = g.line[g.line.length - 1];
    return !g.busy && fam.toMove(latest) === g.side;
  }

  function seek(i: number) {
    const g = match;
    if (!g || !canReview(g)) return;
    const before = g.view;
    g.view = Math.max(0, Math.min(g.line.length - 1, i));
    // 보이는 국면이 바뀌었으면 수를 둘 때와 같은 소리
    if (g.view !== before) placeSound();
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
      lead.textContent = proof.answer ? ui.proofLead(ui.verdict[proof.answer], sideFull(g.side)) : '';
    } else {
      lead.textContent = ui.leadSpar(sideWord(g.side));
    }
    renderSoul();
    setStatus(!atLatest
      ? h('span', { class: 'reviewing' }, ui.reviewing(g.view, last))
      : o
        ? h('span', { class: 'result' }, outcomeText(o))
        : turn === g.side
          ? h('span', {}, ui.yourTurn)
          : h('span', { class: 'thinking' }, ui.thinking),
      !atLatest ? undefined : o ? 'winner' in o ? [o.winner === g.side ? '내' : '상대', '승리'] : undefined : turn === g.side && g.lamp !== null ? runUi[g.lamp ? 'canWin' : 'cannotWin'] : [turn === g.side ? '내' : '상대', '차례']);
    // 지난 국면을 보는 중에는 둘 수 없다
    const effect = atLatest ? g.effect
      : g.view > 0 ? effectOf(fam, g.line[g.view - 1], g.moves[g.view - 1], shown) : null;
    view.update(shown, {
      interactive: atLatest && !o && !g.over && !g.busy && turn === g.side,
      onMove: playerMove,
      effect,
      animate: animate && atLatest,
    });
    const can = canReview(g);
    // 연습 대국의 초기화는 새 판이므로 두지 않는다. 새 게임은 선후공 고르기로 돌아간다(값은 거기서 낸다).
    renderNavigation({
      canBack: can && g.view > 0, canFwd: can && !atLatest,
      first: () => seek(0), back: () => seek(g.view - 1),
      fwd: () => seek(g.view + 1), last: () => seek(g.line.length - 1),
    });
    if (wide()) {
      lead.textContent = ''; actions.replaceChildren();
      controls.replaceChildren(...(proof ? blankKeys() : sparKeys(g.over ? () => importToStudy(g) : null)));
    } else if (!proof) {
      fill(actions,
        g.over ? h('button', { class: 'link', onclick: () => importToStudy(g) }, h('span', {}, ui.importToStudy)) : null,
        h('button', { class: 'link', onclick: newSpar }, h('span', {}, ui.sparNew)));
    }
    renderMoves(g.moves.map((m, i) => ({
      label: moveLabel(fam, g.line[i], m) + (i === g.moves.length - 1 ? endMark(o) : ''), cur: i + 1 === g.view,
      onclick: can ? () => seek(i + 1) : undefined,
    })), o);
    relicSlots?.draw();
  }

  function push(g: Match, m: unknown) {
    const before = g.line[g.line.length - 1];
    const after = playMove(fam, before, m);
    g.effect = effectOf(fam, before, m, after);
    g.lamp = null;
    g.line.push(after);
    g.moves.push(m);
    g.view = g.line.length - 1;
    placeSound();
  }

  function playerMove(m: unknown) {
    const g = match;
    if (!g || g.busy || g.over || g.view !== g.line.length - 1) return;
    push(g, m);
    if (proof && !proof.answer) { askCrankSide(g, proof); return; }
    renderMatch(true);
    if (!checkEnd(g)) maybeAi();
  }

  // ---------- 눌러서 쓰는 물건 ----------
  const myTurn = (g: Match | null): g is Match => !!g && !g.over && !g.busy && fam.toMove(g.line[g.line.length - 1]) === g.side;
  /** 무르면 돌아갈 국면 번호. 기보에서 지난 수를 보고 있고 긴 태엽이 있으면 그 자리까지, 아니면 내 직전 차례까지다. 없으면 -1 */
  function undoTo(g: Match): number {
    const last = g.line.length - 1;
    for (let i = run.owns('longSpring') ? Math.min(g.view, last - 1) : last - 1; i >= 0; i--) if (fam.toMove(g.line[i]) === g.side) return i;
    return -1;
  }
  function rewind(g: Match, to: number) {
    g.line.length = to + 1; g.moves.length = to; g.view = to; g.effect = null; g.lamp = null;
    for (const [id, at] of g.marks) if (at > to) g.marks.delete(id);
    placeSound();
  }
  const winnable = (g: Match) => { const s = g.line[g.line.length - 1]; return solutionOf(s).value(s).winner === g.side; };

  /** 그 물건을 지금 쓸 수 있는지와, 쓰면 하는 일. 지니기만 하는 물건이면 null */
  function relicUse(id: RelicId): RelicUse | null {
    const act = relicOf(id).act, at = session.run?.at;
    if (!act || at === undefined) return null;
    const g = match, left = run.charges(id, at), inProof = !!proof && !!proof.answer && !peek && myTurn(g), note = runUi.usesLeft(left);
    const made = (ready: boolean, go: () => void, label: string = runUi.use, text = note): RelicUse => ({ label, ready: ready && left > 0, note: text, go });
    switch (act) {
      case 'undo': {
        const to = inProof ? undoTo(g!) : -1, spent = !!proof && !run.undosLeft();
        return made(to >= 0 && !spent, () => {
          if (!run.spend(id, at)) return;
          rewind(g!, to);
          if (run.owns('pilotLamp')) g!.lamp = winnable(g!);
          renderMatch(false);
        }, runUi.use, spent ? runUi.undosSpent : note);
      }
      case 'mark': {
        const planted = g?.marks.get(id), last = g ? g.line.length - 1 : 0;
        if (planted === undefined || !proof) return made(inProof, () => { g!.marks.set(id, last); }, runUi.plant);
        return made(inProof && planted < last, () => { if (!run.spend(id, at)) return; g!.marks.delete(id); rewind(g!, planted); renderMatch(false); }, runUi.goBack, runUi.planted(planted));
      }
      case 'preview': {
        const armed = !!proof && !!g?.preview;
        return made(inProof && !armed, () => { if (run.spend(id, at)) g!.preview = true; }, runUi.use, armed ? runUi.armed : note);
      }
      case 'lamp': return made(inProof && g!.lamp === null, () => { if (!run.spend(id, at)) return; g!.lamp = winnable(g!); g!.view = g!.line.length - 1; renderMatch(false); });
      case 'pass': return made(id === 'coin' ? inProof : !proof && mode === 'spar' && myTurn(g), () => {
        if (!run.spend(id, at)) return;
        if (proof) proof.bent = true;
        push(g!, PASS);
        renderMatch(false);
        if (!checkEnd(g!)) maybeAi();
      });
      case 'records': {
        const count = records.list(lv.id).length;
        return { label: runUi.view, ready: inProof && count > 0, note: count ? '' : ui.noRecords, go: showRecords };
      }
      case 'crank': return made(!proof, () => { if (run.spend(id, at)) enterDark(null); });
      case 'reply': return made(!proof && mode === 'solo' && !tree.outcome(), () => {
        if (!run.spend(id, at)) return;
        const s = tree.cursor.state;
        tree.play(chooseMove(fam, solutionOf(s), s)); placeSound(); renderSolo(true);
      });
      case 'swap': return made(!proof, () => { if (run.swapBoard(at)) leaveDark(() => go(placeHash(at))); else notice(runUi.noSpare); }, runUi.use, left ? note : run.dared(at) ? runUi.daredAlready : note);
    }
  }

  /** 크랭크: 첫 수를 두었으니 어느 쪽을 맡을지 고른다. 고르지 않고 닫으면 첫 수를 물린다 */
  function askCrankSide(g: Match, p: Proof) {
    g.busy = true;
    renderMatch(true);
    setStatus(null);
    askSide({
      label: runUi.chooseSide, name: ui.challenge,
      pick: (side, leave) => leave(() => {
        if (proof !== p || g.over) return;
        g.side = side; p.answer = side ? 'SECOND' : 'FIRST'; g.busy = false;
        renderMatch(false);
        if (!checkEnd(g)) maybeAi();
      }),
      cancel: () => { g.busy = false; rewind(g, 0); renderMatch(false); },
    });
  }

  /** 예고등: 기계의 응수까지 놓인 판을 보고, 내 수를 그대로 둘지 고른다. 다른 콘솔이 떠 있으면 닫힐 때까지 기다린다 */
  function askKeep(g: Match) {
    if (match !== g || g.over) return;
    if (chooser || modalOpen || relicSlots?.box.isOpen) { later(() => askKeep(g), 200); return; }
    const done = (keep: boolean) => {
      if (match !== g || g.over) return;
      g.busy = false;
      if (!keep) rewind(g, g.line.length - 3);
      renderMatch(false);
      if (keep) checkEnd(g);
    };
    askYesNo(runUi.keepMove, () => done(true), () => done(false));
  }

  /** 설계도로 보고 있는 기보. 판에는 두지 못한다 */
  let peek: HistoryTree | null = null;
  function showRecords() {
    let close = () => {};
    close = openModal(h('div', { class: 'record-card', 'aria-label': ui.loadTitle },
      h('div', { class: 'record-list' }, ...records.list(lv.id).map((r) => recordRow(r, h('button', { class: 'link', type: 'button', onclick: () => {
        const loaded = HistoryTree.fromRecord(fam, start, r.record);
        close();
        if (loaded && proof) swapTape(() => { peek = loaded.tree; renderPeek(); });
      } }, runUi.view)))),
      h('button', { class: 'btn wide', type: 'button', onclick: () => close() }, ui.cancel),
    ), { dismissible: true });
  }
  const movePeek = (act: (t: HistoryTree) => void) => { if (!peek) return; const before = peek.cursor; act(peek); if (peek.cursor !== before) placeSound(); renderPeek(); };
  const toEnd = (t: HistoryTree) => { while (t.cursor.lastChild) t.redo(); };
  function renderPeek() {
    const node = peek!.cursor;
    setStatus(h('span', {}), runUi.viewing);
    view.update(node.state, { interactive: false, onMove: () => {}, effect: node.effect, animate: false });
    renderNavigation({
      canBack: !!node.parent, canFwd: !!node.lastChild,
      first: () => movePeek((t) => t.toStart()), back: () => movePeek((t) => t.undo()), fwd: () => movePeek((t) => t.redo()), last: () => movePeek(toEnd),
    });
    controls.replaceChildren(blankKeys()[0], h('div', { class: 'key-slot' },
      h('button', { class: 'link', type: 'button', onclick: () => swapTape(() => { peek = null; renderMatch(false); }) }, h('span', {}, runUi.backToGame))));
    movesList.classList.add('tree');
    movesList.replaceChildren(...renderHistoryTree(fam, peek!, (n) => movePeek((t) => t.goTo(n))));
    fitMoveNumbers();
  }

  /** 이기던 자리에서 지는 자리로 간 내 수. 돋보기가 있을 때만 적는다 */
  function missedMoves(): HTMLElement | null {
    const g = match;
    if (!g || !session.run || !run.owns('magnifier')) return null;
    const wins = (s: unknown) => solutionOf(s).value(s).winner === g.side;
    const moves = g.moves.flatMap((m, i) => (fam.toMove(g.line[i]) === g.side && wins(g.line[i]) && !wins(g.line[i + 1]) ? [`${(i >> 1) + 1}${i % 2 ? '…' : '.'} ${moveLabel(fam, g.line[i], m)}`] : []));
    return h('p', { class: 'center' }, runUi.missed(moves.join(', ')));
  }

  function maybeAi() {
    const g = match;
    if (!g || g.over || g.busy) return;
    const state = g.line[g.line.length - 1];
    if (outcomeWithRepetition(fam, g.line) || fam.toMove(state) === g.side) return;
    g.busy = true;
    renderMatch(false);
    // 다른 대국으로 바뀌었거나 기권으로 끝난 대국이면 두지 않는다
    const gone = () => { if (match === g && !g.over) return false; g.busy = false; return true; };
    later(() => {
      if (gone()) return;
      // 톱니의 둘째 칸이 걸리는 순간에 수가 놓인다
      later(() => {
        if (gone()) return;
        push(g, chooseMove(fam, solutionOf(state), state));
        if (g.preview) { g.preview = false; renderMatch(true); askKeep(g); return; }
        g.busy = false;
        renderMatch(true);
        checkEnd(g);
      }, (!lv.quickReply && machine?.think()) || AI_DELAY - THINK_AFTER);
    }, THINK_AFTER);
  }

  function checkEnd(g: Match): boolean {
    const o = outcomeWithRepetition(fam, g.line);
    if (!o) return false;
    g.over = true;
    g.onEnd(o);
    return true;
  }

  // ---------- 답 고르기 ----------
  /** 고르는 즉시 증명이 시작된다. 이 창을 여는 것(정답 선택)이 한 번 더 누르는 확인 역할을 한다. */
  function showAnswerSheet() {
    if (wide()) { showAnswerConsole(); return; }
    let close = () => {};
    const pick = (v: Answer) => h('button', { class: 'btn primary', onclick: () => { close(); enterDark(v); } },
      ui.challenge(sideWord(v === 'FIRST' ? 0 : 1)));
    close = openModal(h('div', { class: 'answer' },
      h('div', { class: 'row' }, pick('FIRST'), pick('SECOND')),
      h('button', { class: 'btn wide', onclick: () => close() }, ui.cancel),
    ), { sheet: true, dismissible: true });
  }

  function showAnswerConsole() {
    // 콘솔이 다 내려간 뒤에 눈을 감는다
    askSide({ label: ui.submit, name: ui.challenge, pick: (side, leave) => leave(() => enterDark(side ? 'SECOND' : 'FIRST')) });
  }

  // ---------- 선후공 고르기 ----------
  /** 넓은 화면에서는 아래에서 콘솔이 올라온다. 판을 보면서 고를 수 있게 뒤는 그대로 둔다 */
  let chooser: { cancel(): void; dispose(): void } | null = null;
  function askSide({ label, name, cost, pick, cancel = () => {} }: {
    label: string;
    /** 읽어 주는 버튼 이름 */
    name(side: string): string;
    /** 고르면 내는 영혼. 콘솔 위로 튀어나온 판에 한 번만 적는다. 낼 수 없으면 버튼이 꺼진다 */
    cost?: { value: number; label: string; short: string | null };
    pick(side: Player, leave: (next?: () => void) => void): void;
    cancel?(): void;
  }) {
    raise(label, cancel, (leave, back) => {
      const button = (side: Player) => h('button', {
        class: 'knob', type: 'button', disabled: !!cost?.short,
        'aria-label': cost ? `${name(sideWord(side))}, ${cost.short ?? cost.label}` : name(sideWord(side)), onclick: () => pick(side, leave),
      }, sideWord(side));
      return h('div', {}, button(0), button(1),
        cost ? h('p', { class: 'tag' }, String(cost.value)) : null,
        h('button', { class: 'cancel', type: 'button', onclick: back }, ui.cancel));
    }, soulSprite);
  }
  /** 기권할지 한 번 더 묻는다. 묻는 동안에도 대국은 멈추지 않는다 */
  function askResign(yes: () => void) {
    askYesNo(ui.resignAsk, yes);
  }
  /** 안내판에 질문을 적고 예와 아니오를 묻는다. 바깥을 누르거나 Esc를 누르면 아니오다 */
  function askYesNo(question: string, yes: () => void, no = () => {}) {
    raise(question, () => {}, (leave) => h('div', { class: 'yes-no' },
      h('button', { type: 'button', onclick: () => leave(yes) }, ui.yes),
      h('button', { type: 'button', onclick: () => leave(no) }, ui.no),
      h('p', { class: 'tag' }, question)), undefined, no);
  }
  /** 아래에서 콘솔을 올린다. leave는 콘솔을 내보낸 다음에 next를 하고, back은 고르지 않고 닫는다 */
  function raise(label: string, cancel: () => void, keys: (leave: (next?: () => void) => void, back: () => void) => HTMLElement, icon?: typeof soulSprite, closed = () => {}) {
    if (chooser || modalOpen) return;
    modalOpen = true;
    const leave = (next = () => {}) => panel.close(() => { panel.el.remove(); panel.dispose(); chooser = null; modalOpen = overlay.childElementCount > 0; if (!disposed) next(); });
    const back = () => { cancel(); leave(closed); };
    const panel = createConsole({ from: 'bottom', label, icon, onCancel: back, keys: keys(leave, back) });
    chooser = { cancel: back, dispose: panel.dispose };
    el.append(panel.el);
    panel.open();
  }

  // ---------- 증명 모드 ----------
  /** 다 검어졌을 때 화면을 바꾼다. 움직임이 끝날 때까지 판과 버튼은 눌리지 않는다. */
  function throughDark(move: typeof enterClosedEyes, change: () => void, onDone = () => {}) {
    closingEyes = true;
    el.inert = true;
    move(() => { closingEyes = false; change(); }, () => {
      el.inert = false;
      if (!disposed) onDone();
    });
  }

  /** 눈을 감은 동안 도전으로 바뀐다. 라플라스는 화면이 다 떠오른 뒤에 둔다. */
  function enterDark(answer: Answer | null) {
    if (session.failEnds()) ceiling ??= createRoomPhoto(ceilingPhoto, LAMP_X);
    throughDark(enterClosedEyes, () => startProof(answer), maybeAi);
  }

  /** 결과 카드를 닫으면 눈을 뜨고 원래 화면으로 돌아온다 */
  function leaveDark(next: () => void) {
    throughDark(leaveClosedEyes, next);
  }

  function startProof(answer: Answer | null) {
    flip?.settle();
    proof = { answer, bent: !answer }; peek = null;
    if (session.run) run.dare(session.run.at);
    if (mode === 'shop') mode = 'solo';
    figure.classList.remove('shopping');
    el.classList.add('proving');
    relight();
    if (wide()) {
      renderTabs(); menuButton.disabled = true;
      machine?.setTab(crank, false, 1); header?.tab(1);
    } else {
      backBtn.style.visibility = tabs.style.visibility = 'hidden';
      footer.replaceChildren();
    }
    startProofGame();
  }

  function startProofGame() {
    const side: Player = proof!.answer === 'SECOND' ? 1 : 0; // 크랭크면 첫 수부터 둔다
    match = newMatch(side, (o) => proofGameEnded(o));
    const resigned = () => {
      if (!proof || !match || match.over) return;
      match.over = true;
      if (session.failEnds()) { wakeSoon(proof); return; }
      showFail(session.fail());
    };
    // 기권: 넓은 화면에서는 도전 버튼이 기권 버튼으로 바뀌고, 누르면 콘솔이 올라와 묻는다
    if (wide()) footer.replaceChildren(h('button', { class: 'btn primary wide', type: 'button', 'data-popup-sound': true, onclick: () => { if (proof && match && !match.over) askResign(resigned); } }, ui.resign));
    else actions.replaceChildren(resignFlag(resigned));
    renderMatch(false);
  }

  /** 좁은 화면의 기권: 빨간 바탕의 흰 깃발. 한 번 누르면 "기권?"이 붙고, 3초 안에 다시 누르면 기권한다 */
  function resignFlag(resigned: () => void): HTMLElement {
    let armed = false;
    const label = h('span', { class: 'resign-label' });
    const flag = h('button', { class: 'resign', type: 'button', 'aria-label': ui.resign }, flagIcon(), label);
    const ask = (on: boolean) => { armed = on; flag.classList.toggle('armed', on); label.textContent = on ? ui.resign + '?' : ''; };
    flag.addEventListener('click', () => {
      if (armed) { resigned(); return; }
      ask(true);
      later(() => ask(false), 3000);
    });
    return flag;
  }

  /** 남은 영혼을 바로 잃고, 끝난 판이 보이게 잠깐 두었다가 패배를 알린다 */
  function wakeSoon(p: Proof, ending = 0) {
    const from = session.soul();
    session.fail();
    later(() => { if (proof === p) loseSoul(from); }, 900 + ending);
  }

  function proofGameEnded(o: Outcome) {
    const p = proof!;
    const g = match!;
    const pass = 'winner' in o && o.winner === g.side;
    chooser?.cancel(); // 기권을 묻거나 물건을 보는 동안 승부가 났으면 콘솔을 거둔다
    if (relicSlots?.box.isOpen) relicSlots.box.close();
    const ending = view.endingTime?.() ?? 0; // 판이 끝나는 연출을 결과 카드가 가리지 않게 기다린다
    // 바로 기록: 결과 화면 전에 빠져나가도 실패나 클리어가 남는다
    if (!pass && session.failEnds()) { wakeSoon(p, ending); return; }
    const soulLost = !pass ? session.fail() : 0;
    const truthBefore = session.truth();
    const gained = pass ? session.win() : 0;
    later(() => {
      if (proof !== p) return;
      if (pass) solved(p.answer!, gained, truthBefore, p.bent);
      else showFail(soulLost);
    }, 900 + ending);
  }

  /** 영혼 값과 이번 변화. delta는 이번에 바뀐 양 */
  function soulResult(delta: number): HTMLElement {
    renderSoul();
    const n = session.soul();
    return h('p', { class: 'center' }, soulBadge(n, {
      label: delta ? ui.soulChange(soulNumber(n - delta), soulNumber(n)) : soulLabel(n),
      from: n - delta, size: 57,
    }));
  }

  /** 이번에 오른 진리. 영혼보다 한 박자 늦게 뜬다(CSS .truth-result). 이미 깬 레벨이면 없음 */
  function truthResult(before: number): HTMLElement | null {
    const n = session.truth();
    if (n === before) return null;
    return h('p', { class: 'center truth-result' }, truthBadge(n, { label: ui.truthChange(before, n), from: before, size: 57 }));
  }

  function showFail(lost: number) {
    actions.replaceChildren();
    sfx.play('result'); // 결과 카드와 함께(승리와 같은 소리)
    let close = () => {};
    close = openModal(h('div', { class: 'result-card' },
      h('h2', { class: 'result-title' }, ui.failTitle),
      soulResult(-lost),
      missedMoves(),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', onclick: () => { close(); leaveDark(enterStudy); } }, ui.backToResearch),
        h('button', { class: 'btn', onclick: () => { close(); leaveDark(() => go(exit.hash)); } }, exit.label)),
    ));
    proof = null;
  }

  /** 런에서 이겼다. 층 화면으로 돌아가고, 관문이었으면 눈을 감고 더 깊은 꿈으로 내려간다 */
  function wonInRun(place: RunPlace, verdict: Answer | null, gained: number) {
    proof = null;
    sfx.play('result');
    const bottom = !run.active(), deeper = !bottom && place.gate;
    const leave = () => {
      close();
      if (bottom) leaveDark(() => go(''));
      else if (deeper) throughDark(fallAsleep, () => go('run'));
      else leaveDark(() => go('run'));
    };
    const close = openModal(h('div', { class: 'result-card success' },
      h('h2', { class: 'result-title' }, ui.successTitle),
      soulResult(gained),
      verdict ? h('p', { class: 'center' }, ui.verdict[verdict]) : null,
      place.openedGate() ? h('p', { class: 'chapter-unlocked' }, runUi.gateOpened) : null,
      bottom ? h('p', { class: 'center fine' }, runUi.bottom) : null,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: leave }, bottom ? ui.home : deeper ? runUi.deeper : runUi.toFloor)),
    ));
  }

  function solved(verdict: Answer, gained: number, truthBefore: number, bent = false) {
    actions.replaceChildren();
    if (session.run) { wonInRun(session.run, bent ? null : verdict, gained); return; }
    const nl = nextLevel(lv.id);
    // 장이 열려도 다음 버튼은 다른 레벨처럼 이 장 안의 다음 레벨로 (열린 장은 알림만)
    const opened = chaptersOpenedBetween(truthBefore, session.truth());
    const target = nl;
    const toEnding = endingDue(truthBefore);
    proof = null;
    sfx.play('result'); // 결과 카드와 함께
    let close = () => {};
    close = openModal(h('div', { class: 'result-card success' },
      h('h2', { class: 'result-title' }, ui.successTitle),
      soulResult(gained),
      truthResult(truthBefore),
      h('p', { class: 'center' }, `${text.name}: ${ui.verdict[verdict]}`),
      opened.length ? h('p', { class: 'chapter-unlocked' }, ui.chapterUnlocked(opened.map((ch) => roman(chapters.indexOf(ch) + 1)))) : null,
      !nl && !toEnding ? h('p', { class: 'fine' }, ui.chapterEnd) : null,
      toEnding ? h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { close(); wakeForGood(); } }, ui.ok)) : h('div', { class: 'row' },
        target ? h('button', { class: 'btn primary', onclick: () => { close(); leaveDark(() => go('level-' + target.id)); } },
          ui.nextLevel) : null,
        h('button', { class: target ? 'btn' : 'btn primary', onclick: () => { close(); leaveDark(() => go('contents')); } }, ui.contents)),
    ));
  }

  /** 마지막 진리를 얻었다. 게임 오버와 똑같이 암전되며 음악이 줄고, 엔딩 화면이 이어서 눈을 뜬다. */
  function wakeForGood() {
    ambience?.setAwake(true);
    music.setDroneOnly(true, BLACKOUT / 1000);
    throughDark((change, onDone) => blackOut(() => { change(); onDone(); }), () => go('ending'));
  }

  // ---------- 키보드 ----------
  const onKey = (e: KeyboardEvent) => {
    if (treeMenu) { if (e.key === 'Escape') closeTreeMenu(); return; }
    if (menu.isOpen) { if (e.key === 'Escape') closeMenu(); return; }
    for (const box of [quit, relicSlots?.box]) if (box?.isOpen) { if (e.key === 'Escape') box.close(); return; }
    if (chooser) { if (e.key === 'Escape') chooser.cancel(); return; }
    if (modalOpen || wakeEl || closingEyes) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'Escape') { openMenu(); return; }
    if (mode === 'shop' && !proof) return;
    if (proof || mode === 'spar') {
      // 라플라스와의 대국: 내 차례이거나 끝난 뒤에만 기보를 넘긴다 (seek가 확인)
      const g = match;
      if (!g) return;
      if (peek) {
        if (e.key === 'ArrowLeft') movePeek((t) => t.undo());
        else if (e.key === 'ArrowRight') movePeek((t) => t.redo());
        else if (e.key === 'Home') movePeek((t) => t.toStart());
        else if (e.key === 'End') movePeek(toEnd);
        return;
      }
      if (e.key === 'ArrowLeft') seek(g.view - 1);
      else if (e.key === 'ArrowRight') seek(g.view + 1);
      else if (e.key === 'Home') seek(0);
      else if (e.key === 'End') seek(g.line.length - 1);
      return;
    }
    if (e.key === 'ArrowLeft') navSolo(() => tree.undo());
    else if (e.key === 'ArrowRight') navSolo(() => tree.redo());
    else if (e.key === 'Home') navSolo(() => tree.toStart());
    else if (e.key === 'End') navSolo(() => { while (tree.cursor.lastChild) tree.redo(); });
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      navSolo(() => { if (tree.sibling(e.key === 'ArrowUp' ? -1 : 1)) e.preventDefault(); });
    }
  };
  window.addEventListener('keydown', onKey);

  enterStudy();
  // 처음 레벨에 들어오면 판을 잠깐 보여 준 뒤 규칙 카드를 띄우고, 닫으면 화면을 짚으며 시스템을 알려 준다.
  const introTalk = () => {
    if (progress.hasSeenTalk(session.intro.id)) return;
    progress.markTalkSeen(session.intro.id);
    showIntro();
  };
  if (!progress.hasSeenRules(session.rulesId)) {
    if (progress.hasSeenTalk(session.intro.id)) showRules(true);
    else later(() => showRules(true, introTalk), eyelidsRemaining() + FIRST_LOOK);
  }
  else introTalk();

  return {
    el,
    dispose() {
      disposed = true;
      ambience?.dispose();
      if (closingEyes) clearEyelids();
      dropCeiling();
      music.setDroneOnly(false);
      closeTreeMenu();
      sizes.disconnect();
      words.disconnect();
      window.removeEventListener('resize', relight);
      cancelAnimationFrame(relightRequest);
      header?.dispose(); machine?.dispose();
      sides?.dispose(); sign?.dispose(); flip?.dispose(); plate?.dispose(); shop?.dispose();
      menu.dispose(); quit?.dispose(); relicSlots?.box.dispose(); chooser?.dispose();
      view.dispose?.();
      window.removeEventListener('keydown', onKey);
      timers.forEach(clearTimeout);
      closeTalk?.();
      // 증명 도중에 나가면 실패로 친다
      if (proof && match && !match.over) session.fail();
    },
  };
}
