// 런의 층 화면: 세트와 관문을 늘어놓고 둘 판을 고른다. 아직 그림 없이 글자뿐이라 좁은 화면 목차의 모양을 빌린다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { boardText, runUi } from '../../content/ko/run';
import { ui } from '../../content/ko/ui';
import { floorPlans } from '../../run/rules';
import { run, type Place } from '../../run/run';
import { placeHash, placeNumber } from '../../run/session';
import { h } from '../dom';
import { soulBadge, soulNumber } from '../soul';

function row(at: Place, floor: number): HTMLElement {
  const state = run.state(at), reward = run.reward(at);
  const tag = state === 'won' ? runUi.won : state === 'locked' ? runUi.locked : reward ? runUi.reward(reward) : '';
  return h('button', {
    class: `level-row${state === 'open' ? '' : ' locked'}`, type: 'button', disabled: state !== 'open', onclick: () => go(placeHash(at)),
  },
    h('span', { class: 'num' }, ui.levelLabel(floor + 1, placeNumber(at).index)),
    h('span', { class: 'name' }, boardText(run.board(at)!).name),
    h('span', { class: 'leader', 'aria-hidden': 'true' }),
    h('span', { class: 'tag' }, tag));
}

export function floorScreen(): Screen {
  const { floors, floor } = run.current(), { sets } = floors[floor], soul = run.soul();
  return {
    el: h('div', { class: 'screen page floor-screen' },
      h('div', { class: 'runhead' }, h('span', { class: 'it' }, ui.title), h('span', {}, `${floor + 1} / ${floorPlans.length}`)),
      h('nav', { class: 'topnav' },
        h('button', { class: 'link', type: 'button', onclick: () => go('') }, '← ' + ui.home)),
      h('h1', { class: 'page-title' }, runUi.floor(floor + 1), soulBadge(soul, { label: ui.soul(soulNumber(soul)) })),
      h('div', { class: 'chapters' },
        ...sets.map((set, s) => h('section', { class: 'chapter' },
          h('h2', {}, runUi.set(s + 1)),
          ...set.map((_, room) => row({ set: s, room }, floor)))),
        h('section', { class: 'chapter' },
          h('h2', {}, runUi.gate),
          row('gate', floor),
          run.gateOpen() ? null : h('p', { class: 'fine' }, runUi.gateLocked)))),
  };
}
