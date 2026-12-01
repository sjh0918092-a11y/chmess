import type { Screen } from '../../app';
import { go } from '../../app';
import { ui } from '../../content/ko/ui';
import { getFamily } from '../../families/registry';
import { levelById, levels } from '../../levels/levels';
import { progress } from '../../store/progress';
import { createView } from '../../views/registry';
import { h } from '../dom';
import { isUnlocked } from '../../levels/progression';

function continueTarget(): string {
  const last = levels.find((l) => l.id === progress.get().lastLevel);
  if (last && isUnlocked(last) && !progress.level(last.id).cleared) return last.id;
  const firstOpen = levels.find((l) => isUnlocked(l) && !progress.level(l.id).cleared);
  const open = levels.filter(isUnlocked);
  return (firstOpen ?? open[open.length - 1] ?? levels[0]).id;
}

export function titleScreen(): Screen {
  const started = Object.keys(progress.get().levels).length > 0 || progress.get().lastLevel !== null;

  // 배경 판: 틱-택틱-토를 무작위로 혼자 두는 연출
  const lv = levelById('tic-tactic-toe') ?? levels[0];
  const fam = getFamily(lv.family);
  const view = createView(lv.family, lv.params);
  let s = fam.init(lv.params);
  let steps = 0;
  view.update(s, { interactive: false });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = () => {
    const ms = fam.moves(s);
    if (fam.outcome(s) || ms.length === 0 || steps > 14) { s = fam.init(lv.params); steps = 0; view.update(s, { interactive: false }); return; }
    const m = ms[Math.floor(Math.random() * ms.length)];
    const next = fam.play(s, m);
    view.update(next, { interactive: false, effect: fam.effect?.(s, m, next), animate: true });
    s = next; steps++;
  };
  for (let i = 0; i < 4; i++) tick();
  const timer = reduce ? 0 : window.setInterval(tick, 1100);

  const el = h('div', { class: 'screen title-screen' },
    h('div', { class: 'runhead' }, h('span', { class: 'it' }, ui.demoNote(levels.length)), h('div', { class: 'title-tools' })),
    h('div', { class: 'title-text' },
      // 'Higher-Order'가 하이픈에서 끊기지 않도록 첫 단어를 묶는다
      h('h1', {}, h('span', { class: 'nowrap' }, ui.title.split(' ')[0]), ' ' + ui.title.split(' ').slice(1).join(' ')),
      h('p', { class: 'subtitle' }, ui.subtitle),
    ),
    h('figure', { class: 'title-board', 'aria-hidden': 'true' }, view.el),
    h('nav', { class: 'menu' },
      h('button', { class: 'btn primary', onclick: () => go('level-' + continueTarget()) }, started ? ui.continue : ui.start),
      h('div', { class: 'menu-links' },
        h('button', { class: 'link', onclick: () => go('contents') }, ui.contents),
        h('button', { class: 'link', onclick: () => go('options') }, ui.options)),
    ),
  );
  return { el, dispose: () => clearInterval(timer) };
}
