import type { Screen } from '../../app';
import { go } from '../../app';
import { contentsEnd, levelTexts } from '../../content/ko/levels';
import { ui } from '../../content/ko/ui';
import { chapters, chapterLevels, levelCode } from '../../levels/levels';
import { isUnlocked, isChapterUnlocked, truth } from '../../levels/progression';
import { progress } from '../../store/progress';
import truthSprite from '../../assets/truth.svg?sprite';
import { MARGIN, PANEL, ROW, roman, type Page } from '../contents/layout';
import type { Writing } from '../contents/drawing';
import { createContentsMachine, warmContents } from '../contents/machine';
import { h } from '../dom';
import { soulBadge, soulNumber, truthBadge } from '../soul';

const WIDE = '(min-width: 1000px)';
const book = chapters.map((chapter) => ({ chapter, levels: chapterLevels(chapter.id) }));
const entries = book.flatMap(({ levels }) => levels);
const nameOf = (id: string) => levelTexts[id]?.name ?? id;

const counts = book.map(({ levels }) => levels.length);
/** 처음 켰을 때 쉬는 틈에 부른다 */
export const warmContentsScreen = () => { if (matchMedia(WIDE).matches) warmContents(counts); };
export const contentsScreen = (): Screen => (matchMedia(WIDE).matches ? machineScreen() : listScreen());

// ---------- 넓은 화면: 톱니로 오르내리는 판 ----------
/** 판에 적을 글. 아직 열리지 않은 장의 레벨 이름은 꿈속의 글자로 보인다 */
function write(page: Page, pen: Writing) {
  const left = MARGIN, right = PANEL - MARGIN, middle = PANEL / 2;
  pen.text(ui.contents, middle, page.title + 33, 'title', { align: 'center' });
  const eye = (x: number, y: number) => {
    const bytes = atob(truthSprite.bits);
    for (let i = 0; i < truthSprite.width * truthSprite.height; i++) if (bytes.charCodeAt(i >> 3) & (1 << (i & 7))) pen.rect(x + i % truthSprite.width, y + Math.floor(i / truthSprite.width), 1, 1);
  };
  book.forEach(({ chapter }, c) => {
    const y = page.heads[c], open = isChapterUnlocked(chapter), numeral = roman(c + 1), need = open ? 0 : pen.width(String(chapter.truth), 'number') + 21;
    const end = pen.text(numeral, middle, y + 28, 'numeral', { align: 'center' }), half = end - middle;
    pen.rect(left, y + 14, middle - half - 15 - left, 2);
    pen.rect(end + 14, y + 14, right - (need ? need + 11 : 0) - end - 14, 2);
    if (!open) { pen.text(String(chapter.truth), right, y + 22, 'number', { align: 'right' }); eye(right - need - 1, y + 5); }
  });
  page.rows.forEach((row, i) => {
    const lv = entries[i], open = isUnlocked(lv), readable = isChapterUnlocked(book[row.chapter].chapter) || open;
    const base = row.y + 21;
    pen.text(levelCode(lv), left + 4, base, 'number', { heavy: open || !readable });
    const x = pen.text(nameOf(lv.id), left + 47, base, 'name', { heavy: open || !readable, strange: !readable });
    const tag = progress.level(lv.id).cleared ? ui.cleared : readable && !open ? ui.locked : '';
    if (tag) pen.text(tag, right - 4, base, 'name', { align: 'right' });
    for (let dot = x + 8; dot < right - 42; dot += 4) pen.rect(dot, base - 3, 1, 1);
  });
  pen.text(contentsEnd, middle, page.end + 13, 'name', { align: 'center', strange: true });
}

function machineScreen(): Screen {
  const buttons = entries.map((lv) => {
    const open = isUnlocked(lv), label = `${levelCode(lv)}. ${isChapterUnlocked(chapters.find((c) => c.id === lv.chapter)!) || open ? nameOf(lv.id) : ui.unreadable}`;
    return h('button', {
      class: 'toc-row', type: 'button', disabled: !open, onclick: () => go('level-' + lv.id),
      'aria-label': `${label} ${open ? (progress.level(lv.id).cleared ? ui.cleared : '') : ui.locked}`.trim(),
    });
  });
  const rows = h('nav', { class: 'toc-rows', 'aria-label': ui.contents }, ...buttons);
  const recent = entries.findIndex((lv) => lv.id === progress.get().lastLevel && isUnlocked(lv));
  const start = recent >= 0 ? recent : Math.max(0, entries.findIndex((lv) => isUnlocked(lv) && !progress.level(lv.id).cleared));
  const machine = createContentsMachine(counts, write, start, (x, y, dot) => {
    rows.style.transform = `translate(${x}px, ${y}px)`;
    rows.style.setProperty('--dot', `${dot}px`);
    point();
  });
  machine.page.rows.forEach((row, i) => buttons[i].style.setProperty('--y', String(row.y)));

  const t = truth(), soul = progress.soul();
  const resume = h('button', { class: 'link', type: 'button', onclick: () => closeMenu() }, ui.resume);
  const menu = h('div', { class: 'pause-menu', role: 'dialog', 'aria-label': ui.menu, hidden: true },
    h('nav', { class: 'topbar-nav' }, resume,
      h('button', { class: 'link', type: 'button', onclick: () => go('options') }, ui.options),
      h('button', { class: 'link pause-home', type: 'button', onclick: () => go('') }, ui.home)));
  const hud = h('div', { class: 'toc-hud' },
    h('button', { class: 'link', type: 'button', onclick: () => openMenu() }, ui.escMenu),
    h('div', { class: 'toc-badges' }, truthBadge(t, { label: ui.truth(t) }), soulBadge(soul, { label: ui.soul(soulNumber(soul)) })));
  const el = h('div', { class: 'screen contents-screen' }, machine.el, rows, hud, menu);

  function openMenu() {
    menu.hidden = false; el.classList.add('paused'); machine.blank(true); machine.mark(null);
    resume.focus({ preventScroll: true });
  }
  function closeMenu() { menu.hidden = true; el.classList.remove('paused'); machine.blank(false); }

  // 가리킨 줄: 판이 움직이면 마우스 밑의 줄도 바뀐다. 키보드로 고른 줄이 있으면 그것을 따른다
  let mouse: { x: number; y: number } | null = null;
  function point() {
    if (!menu.hidden) return;
    const chosen = buttons.findIndex((b) => b.matches(':focus-visible'));
    const box = rows.getBoundingClientRect(), inside = mouse && mouse.x >= box.left + MARGIN * machine.size().dot && mouse.x < box.left + (PANEL - MARGIN) * machine.size().dot;
    const under = inside ? machine.rowAt(mouse!.y) : null;
    machine.mark(under !== null && !buttons[under].disabled ? under : chosen >= 0 ? chosen : null);
  }
  const move = (e: PointerEvent) => { mouse = { x: e.clientX, y: e.clientY }; point(); };
  const leave = () => { mouse = null; point(); };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    if (menu.hidden && e.deltaY) machine.roll(e.deltaMode === 1 ? e.deltaY * 36 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY);
  };
  rows.addEventListener('focusin', (e) => { const i = buttons.indexOf(e.target as HTMLButtonElement); if (i >= 0 && buttons[i].matches(':focus-visible')) { mouse = null; machine.show(i); } point(); });
  rows.addEventListener('focusout', () => point());
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); if (menu.hidden) openMenu(); else closeMenu(); return; }
    if (!menu.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const page = window.innerHeight * .5;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const step = e.key === 'ArrowDown' ? 1 : -1, at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      let next = at < 0 ? start : at + step;
      while (buttons[next]?.disabled) next += step;
      if (buttons[next]) buttons[next].focus({ preventScroll: true });
      else machine.roll(step * 3 * ROW * machine.size().dot); // 열린 레벨이 더 없으면 판만 굴린다
    } else if (e.key === 'PageDown' || e.key === 'PageUp') machine.roll(e.key === 'PageDown' ? page : -page);
    else if (e.key === 'Home' || e.key === 'End') machine.toEnd(e.key === 'Home' ? 'top' : 'bottom');
    else return;
    e.preventDefault();
  }
  const media = matchMedia(WIDE), swap = () => go('contents');
  el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave); el.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('keydown', key); media.addEventListener('change', swap);
  return {
    el,
    dispose() { machine.dispose(); window.removeEventListener('keydown', key); media.removeEventListener('change', swap); },
  };
}

// ---------- 좁은 화면: 목록 ----------
function listScreen(): Screen {
  const list = h('div', { class: 'chapters' }, ...book.map(({ chapter, levels }, c) => h('section', { class: 'chapter' },
    h('h2', {}, roman(c + 1),
      // 잠긴 장은 필요한 진리만 눈 아이콘으로 적는다
      !isChapterUnlocked(chapter) && chapter.truth ? truthBadge(chapter.truth, { label: ui.chapterRequirement(chapter.truth) }) : null),
    ...levels.map((lv) => {
      const open = isUnlocked(lv), { cleared } = progress.level(lv.id);
      return h('button', { class: `level-row${open ? '' : ' locked'}${cleared ? ' done' : ''}`, disabled: !open, onclick: () => go('level-' + lv.id) },
        h('span', { class: 'num' }, levelCode(lv)),
        h('span', { class: 'name' }, nameOf(lv.id)),
        h('span', { class: 'leader', 'aria-hidden': 'true' }),
        h('span', { class: 'tag' }, open ? (cleared ? ui.cleared : '·') : ui.locked));
    }))));
  const t = truth(), media = matchMedia(WIDE), swap = () => go('contents');
  media.addEventListener('change', swap);
  return {
    el: h('div', { class: 'screen page' },
      h('div', { class: 'runhead' }, h('span', { class: 'it' }, ui.title), h('span', {}, '')),
      h('nav', { class: 'topnav' }, h('button', { class: 'link', onclick: () => go('') }, '← ' + ui.back), h('span', {})),
      h('h1', { class: 'page-title' }, ui.contents, truthBadge(t, { label: ui.truth(t) })),
      list),
    dispose() { media.removeEventListener('change', swap); },
  };
}
