import type { TwoPilesMove, TwoPilesParams, TwoPilesState } from '../families/twopiles';
import { h } from '../ui/dom';
import { loadSkull } from '../ui/skullParts';
import { SKULL_PARTS, skullLayout, type SkullPose } from '../ui/skullPartsLayout';
import { remainingTeeth } from '../ui/skullTeeth';
import type { BoardView, ViewOptions } from './types';

const WIDTH = 140, HEIGHT = 232, JAW = 28;
const NAMES = ['위턱', '아래턱'];
const TEETH = SKULL_PARTS.filter(name => name.startsWith('tooth_'));
const DURATION = 420, STAGGER = 25;

export function createSkullView(p: TwoPilesParams): BoardView {
  const canvas = h('canvas', { class: 'skull-canvas', role: 'img', 'aria-label': '이빨을 뽑을 해골' });
  const stage = h('div', { class: 'skull-stage' }, canvas);
  const counts = NAMES.map(() => h('strong'));
  const groups = NAMES.map(name => h('div', { class: 'skull-buttons', role: 'group', 'aria-label': `${name}에서 뽑을 개수` }));
  const hint = h('p', { class: 'skull-hint', 'aria-live': 'polite' });
  const el = h('div', { class: 'skull-view' },
    h('div', { class: 'skull-counts' }, ...NAMES.map((name, i) =>
      h('p', { class: i ? 'skull-lower' : 'skull-upper' }, h('span', {}, name), counts[i]))),
    stage,
    h('div', { class: 'skull-controls' }, ...groups.map((group, i) =>
      h('div', { class: i ? 'skull-lower' : 'skull-upper' }, group))), hint);
  const context = canvas.getContext('2d')!;
  let skull: Awaited<ReturnType<typeof loadSkull>> | null = null;
  let state: TwoPilesState | null = null;
  let options: ViewOptions = { interactive: false };
  let hover: TwoPilesMove | null = null;
  let extraction: { names: string[]; pile: number; start: number } | null = null;
  let frame = 0, scale = 1, disposed = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function visibleTeeth() {
    return state ? state.piles.flatMap((n, i) => remainingTeeth(i, p.piles[i], n)) : [];
  }

  function render(now = performance.now()) {
    if (disposed || !skull || !state) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const visible = visibleTeeth();
    const parts: SkullPose['parts'] = {};
    const preview = hover && !extraction
      ? remainingTeeth(hover.pile, p.piles[hover.pile], state.piles[hover.pile]).slice(0, hover.take) : [];
    for (const name of preview) parts[name] = { y: hover!.pile === 0 ? 3 : -3 };
    skull.draw(context, -30 * scale, 0, scale, {
      jaw: { y: JAW }, hidden: TEETH.filter(name => !visible.includes(name)), parts,
    });
    // 작은 점선으로 뽑힐 이빨을 짚는다. 키보드 포커스도 같은 미리보기를 쓴다.
    context.strokeStyle = getComputedStyle(el).getPropertyValue('--ink').trim() || '#11190e';
    context.lineWidth = scale;
    context.setLineDash([2 * scale, 2 * scale]);
    for (const part of skullLayout({ jaw: { y: JAW }, parts }).filter(part => preview.includes(part.name))) {
      context.strokeRect((part.x - 31) * scale, (part.y - 1) * scale, (part.w + 2) * scale, (part.h + 2) * scale);
    }
    context.setLineDash([]);
    if (!extraction) return;
    const elapsed = now - extraction.start;
    extraction.names.forEach((name, i) => {
      const t = Math.max(0, Math.min(1, (elapsed - Math.min(i * STAGGER, 100)) / DURATION));
      const direction = extraction!.pile === 0 ? 1 : -1;
      const shake = t < .2 ? Math.round(Math.sin(t * 90)) : 0;
      // 잇몸에서 뿌리까지 꺼낸 뒤 위로 날린다. 다른 조각보다 앞에 그려 뿌리가 보인다.
      const pull = Math.min(1, t / .6) * 23 * direction;
      const fly = Math.max(0, (t - .6) / .4);
      context.globalAlpha = 1 - fly;
      skull!.draw(context, -30 * scale, 0, scale, {
        jaw: { y: JAW }, hidden: SKULL_PARTS.filter(part => part !== name),
        parts: { [name]: { x: shake + Math.round(fly * (i % 2 ? 8 : -8)), y: Math.round(pull - fly * 65) } },
      });
    });
    context.globalAlpha = 1;
    if (elapsed >= DURATION + Math.min((extraction.names.length - 1) * STAGGER, 100)) {
      extraction = null;
      el.classList.remove('extracting');
      hint.textContent = state.piles.every(n => n === 0) ? '이빨을 모두 뽑았습니다.' : '한쪽 턱에서 뽑을 개수를 고르세요.';
      refreshButtons();
      render();
    } else frame = requestAnimationFrame(render);
  }

  function preview(move: TwoPilesMove | null) {
    if (extraction) return;
    hover = move;
    hint.textContent = move ? `${NAMES[move.pile]}에서 ${move.take}개 뽑기` : '한쪽 턱에서 뽑을 개수를 고르세요.';
    if (!extraction) render();
  }

  function refreshButtons() {
    if (!state) return;
    groups.forEach((group, i) => {
      for (const button of group.querySelectorAll<HTMLButtonElement>('button')) {
        const take = Number(button.dataset.take);
        button.disabled = !options.interactive || !!extraction || take > state!.piles[i];
        button.classList.toggle('key', !!(options.highlight as TwoPilesMove[] | undefined)?.some(m => m.pile === i && m.take === take));
      }
    });
  }

  groups.forEach((group, pile) => group.append(...Array.from({ length: p.piles[pile] }, (_, j) => {
    const take = j + 1, move = { pile, take };
    return h('button', {
      class: 'btn take', type: 'button', 'data-take': take,
      'aria-label': `${NAMES[pile]}에서 이빨 ${take}개 뽑기`,
      onpointerenter: () => { if (options.interactive && !extraction && take <= (state?.piles[pile] ?? 0)) preview(move); },
      onpointerleave: () => preview(null),
      onfocus: () => preview(move), onblur: () => preview(null),
      onclick: () => {
        if (options.interactive && !extraction && take <= (state?.piles[pile] ?? 0)) options.onMove?.(move);
      },
    }, String(take));
  })));

  function resize() {
    if (disposed) return;
    const dpr = window.devicePixelRatio || 1;
    scale = Math.max(1, Math.floor(Math.min(stage.clientWidth / WIDTH, stage.clientHeight / HEIGHT) * dpr));
    canvas.width = WIDTH * scale; canvas.height = HEIGHT * scale;
    canvas.style.width = `${canvas.width / dpr}px`; canvas.style.height = `${canvas.height / dpr}px`;
    el.style.setProperty('--skull-height', `${canvas.height / dpr}px`);
    // 연출 중에는 기존 rAF가 다음 프레임에 다시 그린다.
    if (!extraction) render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  window.addEventListener('resize', resize);
  void loadSkull('--light').then(loaded => {
    if (disposed) return;
    skull = loaded; el.dataset.loaded = 'true'; resize();
  }).catch(() => { if (!disposed) hint.textContent = '해골을 불러오지 못했습니다. 페이지를 새로고침해 주세요.'; });

  return {
    el,
    update(raw, opts) {
      const next = raw as TwoPilesState;
      const changed = !state || next.piles.some((n, i) => n !== state!.piles[i]);
      const old = state;
      options = opts;
      if (changed) {
        cancelAnimationFrame(frame); extraction = null; hover = null;
        if (old && opts.animate && !reducedMotion.matches && skull) {
          const pile = next.piles.findIndex((n, i) => n < old.piles[i]);
          if (pile >= 0 && next.piles.every((n, i) => i === pile || n === old.piles[i])) {
            extraction = { pile, start: performance.now(), names: remainingTeeth(pile, p.piles[pile], old.piles[pile]).slice(0, old.piles[pile] - next.piles[pile]) };
          }
        }
      }
      state = next;
      Object.assign(el.dataset, { piles: next.piles.join(','), turn: String(next.turn) });
      canvas.setAttribute('aria-label', `해골: 윗니 ${next.piles[0]}개, 아랫니 ${next.piles[1]}개`);
      counts.forEach((count, i) => { count.textContent = `${next.piles[i]}개`; });
      el.classList.toggle('extracting', !!extraction);
      hint.textContent = extraction ? `${NAMES[extraction.pile]}에서 ${extraction.names.length}개 뽑는 중…`
        : next.piles.every(n => n === 0) ? '이빨을 모두 뽑았습니다.' : '한쪽 턱에서 뽑을 개수를 고르세요.';
      refreshButtons();
      // AI가 생각 중으로 바뀌는 같은 국면 갱신은 진행 중인 연출을 끊지 않는다.
      if (changed || !extraction) render();
    },
    dispose() {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect();
      window.removeEventListener('resize', resize);
    },
  };
}
