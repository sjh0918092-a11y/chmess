// 개발용: 런의 판에서 Q를 누르면 그 판이 그 층에 쉬운지 어려운지 매기는 창이 뜬다. 모은 것은 JSON으로 빼낸다.
import { rateUi } from '../content/ko/run';
import { SCORES, playRatings, type RatedPlace } from '../store/playRatings';
import { fill, h } from './dom';

/** 지금 화면의 판을 돌려주는 함수를 받는다. 런의 판이 아니면 없다 */
export function installRateTool(placeNow: () => RatedPlace | null) {
  let back: HTMLElement | null = null, focused: HTMLElement | null = null;
  const app = () => document.getElementById('app')!;

  function close() {
    back?.remove(); back = null;
    app().inert = false;
    focused?.focus({ preventScroll: true });
  }

  function open() {
    const at = placeNow(), box = h('div', {}), note = h('p', { class: 'rate-note', 'aria-live': 'polite' });
    const say = (text: string) => { note.textContent = text; };
    const count = () => { const n = playRatings.list().length; say(rateUi.count(n)); return n; };
    const keys = at ? SCORES.map((score) => h('button', {
      type: 'button', onclick: () => {
        const ok = playRatings.rate(at, score);
        mark();
        say(ok ? rateUi.saved(score, playRatings.list().length) : rateUi.failed);
        out.forEach((b) => { b.disabled = !playRatings.list().length; });
      },
    }, rateUi.score(score))) : [];
    const mark = () => {
      const now = at && playRatings.find(at)?.score;
      keys.forEach((k, i) => { k.classList.toggle('on', SCORES[i] === now); k.setAttribute('aria-pressed', String(SCORES[i] === now)); });
    };
    const copy = async () => {
      try { await navigator.clipboard.writeText(playRatings.json()); say(rateUi.copied(playRatings.list().length)); } catch { say(rateUi.copyFailed); }
    };
    const download = () => {
      const url = URL.createObjectURL(new Blob([playRatings.json()], { type: 'application/json' }));
      h('a', { href: url, download: `chmess-ratings-${new Date().toISOString().slice(0, 10)}.json` }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const out = [h('button', { class: 'btn', type: 'button', onclick: () => void copy() }, rateUi.copy), h('button', { class: 'btn', type: 'button', onclick: download }, rateUi.download)];
    fill(box,
      h('h2', {}, at ? rateUi.title(at) : rateUi.noBoard),
      at ? h('div', { class: 'rate-ends', 'aria-hidden': 'true' }, h('span', {}, rateUi.easy), h('span', {}, rateUi.fair), h('span', {}, rateUi.hard)) : null,
      at ? h('div', { class: 'rate-keys', role: 'group', 'aria-label': rateUi.scale }, ...keys) : null,
      note,
      h('div', { class: 'row' }, ...out, h('button', { class: 'btn', type: 'button', onclick: close }, rateUi.close)));
    mark();
    const empty = !count();
    out.forEach((b) => { b.disabled = empty; });
    const dialog = h('div', { class: 'modal rate-tool', role: 'dialog', 'aria-modal': 'true', 'aria-label': rateUi.scale, tabindex: '-1' }, box);
    back = h('div', { class: 'backdrop', onclick: (e) => { if (e.target === back) close(); } }, dialog);
    focused = document.activeElement as HTMLElement | null;
    app().inert = true;
    document.body.append(back);
    back.classList.add('in');
    dialog.focus({ preventScroll: true });
  }

  // 한글 입력 상태에서도 먹게 키의 자리로 본다. 창이 떠 있는 동안에는 뒤의 화면이 키를 받지 않는다
  window.addEventListener('keydown', (e) => {
    const plain = !(e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey), q = e.code === 'KeyQ' && plain;
    if (back) {
      e.stopImmediatePropagation();
      if (q || e.key === 'Escape') { e.preventDefault(); close(); }
      return;
    }
    if (!q || (e.target instanceof Element && e.target.closest('textarea, select, [contenteditable="true"], input:not([type="range"], [type="checkbox"], [type="radio"])'))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    open();
  }, true);
}
