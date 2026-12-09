// 프롤로그: 640×360 가상 화면 가운데 라플라스 전신 입상, 아래 대화창.
// 클릭·Enter·Space로 넘기고, 건너뛰기는 아직 질문을 받지 않았으면 질문 입력으로 간다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { prologue, questionMaxLength, speaker, type PrologueStep } from '../../content/ko/prologue';
import { ui } from '../../content/ko/ui';
import { progress } from '../../store/progress';
import { h } from '../dom';
import { standing } from '../laplace';
import { createSprite } from '../sprite';
import { createVirtualScreen } from '../virtualScreen';
import { continueTarget } from './title';

const TYPE_MS = 35;

export function prologueScreen(): Screen {
  const screen = createVirtualScreen('prologue-screen');
  const sprite = createSprite('prologue-standing', ui.laplace);
  const name = h('p', { class: 'dialog-name' });
  const body = h('div', { class: 'dialog-body', 'aria-live': 'polite' });
  const next = h('span', { class: 'dialog-next', 'aria-hidden': 'true' }, '▼');
  const box = h('section', { class: 'dialog-box' }, name, body, next);
  const skip = h('button', { class: 'link', onclick: () => skipAhead() }, ui.skip);
  const tools = h('div', { class: 'prologue-tools' }, skip);
  screen.stage.append(sprite.el, box, tools);
  const { el, stage } = screen;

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
    name.hidden = false;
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
    name.hidden = true;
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
      } else if ((e.key === 'Enter' || e.key === ' ') && !items.includes(e.target as HTMLButtonElement)) {
        // 다른 곳을 눌러 선택지에서 포커스가 빠졌어도 키보드로 고를 수 있게 한다.
        e.preventDefault();
        items[selected].click();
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
  // 선택지를 고르면 선택 창이 바로 사라지므로, 지금 위치가 아니라 클릭이 시작된 경로로 판단한다.
  stage.addEventListener('click', (e) => {
    const path = e.composedPath();
    if (path.includes(box) || path.includes(tools)) return;
    proceed();
  });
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
      screen.dispose();
      window.removeEventListener('keydown', onKey);
    },
  };
}
