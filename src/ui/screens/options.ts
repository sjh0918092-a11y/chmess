import type { Screen } from '../../app';
import { go } from '../../app';
import { ui } from '../../content/ko/ui';
import { progress } from '../../store/progress';
import { h } from '../dom';

export function optionsScreen(): Screen {
  const resetArea = h('div', { class: 'reset' });
  const renderReset = (stage: 'idle' | 'confirm' | 'done') => {
    if (stage === 'idle') resetArea.replaceChildren(h('button', { class: 'link', onclick: () => renderReset('confirm') }, ui.resetProgress));
    else if (stage === 'confirm') resetArea.replaceChildren(
      h('p', {}, ui.resetConfirm),
      h('div', { class: 'row' },
        h('button', { class: 'btn danger', onclick: () => { progress.reset(); renderReset('done'); } }, ui.resetDo),
        h('button', { class: 'btn', onclick: () => renderReset('idle') }, ui.cancel)),
    );
    else resetArea.replaceChildren(h('p', { class: 'fine' }, ui.resetDone));
  };
  renderReset('idle');

  const el = h('div', { class: 'screen page' },
    h('div', { class: 'runhead' }, h('span', { class: 'it' }, ui.title), h('span', {}, '')),
    h('nav', { class: 'topnav' }, h('button', { class: 'link', onclick: () => go('') }, '← ' + ui.back), h('span', {})),
    h('h1', { class: 'page-title' }, ui.options),
    h('section', { class: 'card' }, h('h2', {}, ui.resetProgress), resetArea),
  );
  return { el };
}
