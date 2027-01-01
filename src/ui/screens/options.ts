import type { Screen } from '../../app';
import { go } from '../../app';
import { ui } from '../../content/ko/ui';
import { run } from '../../run/run';
import { progress } from '../../store/progress';
import { volume, VOLUME_MAX, type Channel } from '../../store/volume';
import { setVolume } from '../audio';
import { h } from '../dom';

function volumeRow(channel: Channel, name: string) {
  const pips = Array.from({ length: VOLUME_MAX }, () => h('i'));
  const value = h('output', { 'aria-live': 'polite' });
  const step = (by: number) => { setVolume(channel, volume.get(channel) + by); render(); };
  const down = h('button', { class: 'btn', type: 'button', 'aria-label': `${name} ${ui.volumeDown}`, onclick: () => step(-1) }, '−');
  const up = h('button', { class: 'btn', type: 'button', 'aria-label': `${name} ${ui.volumeUp}`, onclick: () => step(1) }, '+');
  function render() {
    const level = volume.get(channel);
    pips.forEach((pip, i) => pip.classList.toggle('on', i < level));
    value.textContent = String(level);
    down.disabled = level === 0;
    up.disabled = level === VOLUME_MAX;
  }
  render();
  return h('div', { class: 'volume-row', role: 'group', 'aria-label': name },
    h('span', { class: 'volume-name' }, name), down, h('span', { class: 'volume-pips', 'aria-hidden': 'true' }, ...pips), up, value);
}

export function optionsScreen(): Screen {
  const resetArea = h('div', { class: 'reset' });
  const renderReset = (stage: 'idle' | 'confirm' | 'done') => {
    if (stage === 'idle') resetArea.replaceChildren(h('button', { class: 'link', onclick: () => renderReset('confirm') }, ui.resetProgress));
    else if (stage === 'confirm') resetArea.replaceChildren(
      h('p', {}, ui.resetConfirm),
      h('div', { class: 'row' },
        h('button', { class: 'btn danger', onclick: () => { progress.reset(); run.reset(); renderReset('done'); } }, ui.resetDo),
        h('button', { class: 'btn', onclick: () => renderReset('idle') }, ui.cancel)),
    );
    else resetArea.replaceChildren(h('p', { class: 'fine' }, ui.resetDone));
  };
  renderReset('idle');

  const el = h('div', { class: 'screen page' },
    h('div', { class: 'runhead' }, h('span', { class: 'it' }, ui.title), h('span', {}, '')),
    h('nav', { class: 'topnav' }, h('button', { class: 'link', onclick: () => go('') }, '← ' + ui.back), h('span', {})),
    h('h1', { class: 'page-title' }, ui.options),
    h('section', { class: 'card' },
      h('h2', { class: 'panel-title' }, ui.sound),
      h('div', { class: 'volume' }, volumeRow('music', ui.volumeMusic), volumeRow('effects', ui.volumeEffects))),
    h('section', { class: 'card' }, resetArea),
    h('section', { class: 'card fine' },
      h('h2', { class: 'panel-title' }, '소재 출처'),
      h('p', { class: 'english' }, h('a', { href: 'https://sketchfab.com/3d-models/skeleton-4de7b96a351a4a35b1b6e5415277ff07', target: '_blank', rel: 'noopener noreferrer' }, '“Skeleton”'), ' by Diego Luján García'),
      h('p', { class: 'english' }, h('a', { href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noopener noreferrer' }, 'CC BY 4.0')),
      h('p', {}, '손·두개골·아래턱·치아·손발뼈·등뼈를 따로 렌더링하고 1비트 픽셀 아트로 변환했습니다. 발치의 해골은 스텐실 도색으로 표현했습니다.')),
  );
  return { el };
}
