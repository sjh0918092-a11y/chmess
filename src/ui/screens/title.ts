import type { Screen } from '../../app';
import { go } from '../../app';
import { ui } from '../../content/ko/ui';
import { levels } from '../../levels/levels';
import { progress } from '../../store/progress';
import { createKingDemo } from '../kingDemo';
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

  const demo = createKingDemo();

  const el = h('div', { class: 'screen title-screen' },
    h('div', { class: 'runhead' }, h('span', { class: 'it' }, `v${__APP_VERSION__}`), h('div', { class: 'title-tools' })),
    h('div', { class: 'title-text' },
      // 'Higher-Order'가 하이픈에서 끊기지 않도록 첫 단어를 묶는다
      h('h1', {}, h('span', { class: 'nowrap' }, ui.title.split(' ')[0]), ' ' + ui.title.split(' ').slice(1).join(' ')),
      h('p', { class: 'subtitle' }, ui.subtitle),
    ),
    h('figure', { class: 'title-board' }, demo.el),
    h('nav', { class: 'menu' },
      h('button', { class: 'btn primary menu-button', onclick: () => go('level-' + continueTarget()) },
        h('span', { class: 'menu-label' }, started ? ui.continue : ui.start)),
      h('div', { class: 'menu-links' },
        h('button', { class: 'link menu-button', onclick: () => go('contents') }, h('span', { class: 'menu-label' }, ui.contents)),
        h('button', { class: 'link menu-button', onclick: () => go('options') }, h('span', { class: 'menu-label' }, ui.options))),
    ),
  );
  return { el, dispose: demo.dispose };
}
