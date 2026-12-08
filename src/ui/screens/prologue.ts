// 프롤로그: 가운데 라플라스 전신 입상, 아래 대화창.
// 클릭·Enter·Space로 넘기고, 건너뛰기는 아직 질문을 받지 않았으면 질문 입력으로 간다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { prologue, questionMaxLength, speaker, type PrologueStep } from '../../content/ko/prologue';
import { ui } from '../../content/ko/ui';
import { progress } from '../../store/progress';
import { h } from '../dom';
import { standing } from '../laplace';
import { createSpriteView } from '../sprite';
import { continueTarget } from './title';

const TYPE_MS = 35;
/** 입상에서 대화창 위로 꼭 보여야 하는 높이 (원본 픽셀). 허리띠와 허리에 올린 손까지다. */
const STANDING_VISIBLE = 250;

export function prologueScreen(): Screen {
  const stage = h('div', { class: 'prologue-stage' });
  // 대화창이 다리 쪽을 덮으므로, 허리띠까지 대화창 위에 보이는 가장 큰 배율로 그린다.
  // 대화창 높이는 대사 길이에 따라 바뀌므로 최소 높이로 계산해 대사마다 배율이 흔들리지 않게 한다.
  const sprite = createSpriteView(stage, ui.laplace, (s, content, dpr) => {
    const boxStyle = getComputedStyle(box);
    const above = content.height - parseFloat(boxStyle.bottom) - parseFloat(boxStyle.minHeight);
    return Math.min(Math.floor(content.width * dpr / s.width), Math.floor(above * dpr / STANDING_VISIBLE));
  });
  const name = h('p', { class: 'dialog-name' });
  const body = h('div', { class: 'dialog-body', 'aria-live': 'polite' });
  const next = h('span', { class: 'dialog-next', 'aria-hidden': 'true' }, '▼');
  const box = h('section', { class: 'dialog-box' }, name, body, next);
  const skip = h('button', { class: 'link', onclick: () => skipAhead() }, ui.skip);
  const el = h('div', { class: 'screen prologue-screen' },
    h('div', { class: 'prologue-tools' }, skip),
    stage, box);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const inputIndex = prologue.findIndex((s) => 'input' in s);
  let index = -1;
  let typing = 0;
  let shown = 0;
  let fullText = '';
  let textNode: Text | null = null;
  let choiceWindow: HTMLElement | null = null;
  let choiceKey: ((e: KeyboardEvent) => void) | null = null;

  function stopTyping() {
    clearInterval(typing);
    typing = 0;
    if (textNode) textNode.data = fullText;
    box.classList.remove('typing');
  }

  function say(step: Extract<PrologueStep, { text: string }>) {
    sprite.show(standing[step.face]);
    name.textContent = speaker;
    fullText = step.text;
    textNode = document.createTextNode('');
    body.replaceChildren(h('p', { class: 'dialog-text' }, textNode));
    box.classList.add('waiting');
    if (reduce.matches) { textNode.data = fullText; return; }
    shown = 0;
    box.classList.add('typing');
    typing = window.setInterval(() => {
      shown++;
      textNode!.data = fullText.slice(0, shown);
      if (shown >= fullText.length) stopTyping();
    }, TYPE_MS);
  }

  function ask(prompt: string) {
    name.textContent = '';
    box.classList.remove('waiting');
    const input = h('input', {
      class: 'dialog-input', type: 'text', maxlength: questionMaxLength, autocomplete: 'off',
      'aria-label': prompt,
    });
    const submit = h('button', { class: 'btn primary small', type: 'submit', disabled: true }, ui.confirm);
    input.addEventListener('input', () => { submit.disabled = !input.value.trim(); });
    const form = h('form', { class: 'dialog-form' }, input, submit);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const question = input.value.trim();
      if (!question) return;
      progress.setQuestion(question);
      advance();
    });
    body.replaceChildren(h('p', { class: 'dialog-text' }, prompt), form);
    input.focus();
  }

  /** 대화창의 마지막 대사는 그대로 두고, 대화창 오른쪽 위에 작은 선택 창을 띄운다. */
  function choose(options: string[]) {
    box.classList.remove('waiting');
    let selected = 0;
    const items = options.map((label, i) => h('button', {
      class: 'choice-item', type: 'button', role: 'menuitem',
      onclick: () => advance(),
      onmouseenter: () => select(i),
      onfocus: () => select(i),
    }, label));
    const select = (i: number) => {
      selected = (i + items.length) % items.length;
      items.forEach((item, j) => item.classList.toggle('on', j === selected));
    };
    choiceKey = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        select(selected + (e.key === 'ArrowDown' ? 1 : -1));
        items[selected].focus();
      }
    };
    choiceWindow = h('div', { class: 'choice-window', role: 'menu' }, ...items);
    box.append(choiceWindow);
    select(0);
    items[0].focus();
  }

  function show(i: number) {
    stopTyping();
    choiceWindow?.remove();
    choiceWindow = choiceKey = null;
    index = i;
    const step = prologue[i];
    if (!step) return finish();
    if ('text' in step) say(step);
    else if ('input' in step) ask(step.input);
    else choose(step.choice);
  }

  function advance() { show(index + 1); }

  function finish() {
    progress.markPrologueSeen();
    go('level-' + continueTarget());
  }

  function skipAhead() {
    if (inputIndex > index && !progress.get().question) show(inputIndex);
    else finish();
  }

  /** 대사를 넘긴다. 글자가 나오는 중이면 먼저 문장을 다 보여 준다. */
  function proceed() {
    const step = prologue[index];
    if (!step || !('text' in step)) return;
    if (typing) stopTyping();
    else advance();
  }

  box.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('button, input, form')) return;
    proceed();
  });
  stage.addEventListener('click', proceed);
  const onKey = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (choiceKey) return choiceKey(e);
    if (e.repeat) return;
    if ((e.target as HTMLElement).closest?.('input, button')) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); proceed(); }
  };
  window.addEventListener('keydown', onKey);

  show(0);
  return {
    el,
    dispose() {
      stopTyping();
      sprite.dispose();
      window.removeEventListener('keydown', onKey);
    },
  };
}
