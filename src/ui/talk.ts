// 레벨 화면 위에 띄우는 라플라스 대화. 프롤로그와 같은 640×360 가상 화면·대화창을 쓰고,
// 스탠딩 대신 초상화(좌우반전, 위에서 124줄)를 대화창 왼쪽에 세운다.
// 화면을 어둡게 덮지 않아 판은 보이지만, 대사가 떠 있는 동안에는 판과 버튼을 누를 수 없다.
import { speaker } from '../content/ko/prologue';
import type { TalkLine } from '../content/ko/talks';
import { ui } from '../content/ko/ui';
import { h } from './dom';
import { portraits } from './laplace';
import { createSprite, type Sprite } from './sprite';
import { createVirtualScreen } from './virtualScreen';

const TYPE_MS = 35;
/** 초상화는 턱 밑 그림자까지만 쓴다. 비트열은 행 순서라 높이만 줄이면 위쪽만 그려진다. */
const PORTRAIT_ROWS = 124;
const cropped = (sprite: Sprite): Sprite => ({ ...sprite, height: Math.min(sprite.height, PORTRAIT_ROWS) });

/** 대사를 차례로 보여 주고, 마지막 대사를 넘기면 끝난다. 돌려준 함수로 중간에 닫을 수 있다. */
export function showTalk(parent: HTMLElement, lines: TalkLine[], onDone: () => void): () => void {
  const screen = createVirtualScreen('talk-overlay');
  const portrait = createSprite('talk-portrait', ui.laplace);
  const name = h('p', { class: 'dialog-name' }, speaker);
  const body = h('div', { class: 'dialog-body', 'aria-live': 'polite' });
  const next = h('span', { class: 'dialog-next', 'aria-hidden': 'true' }, '▼');
  const box = h('section', { class: 'dialog-box waiting' }, name, body, next);
  screen.stage.append(portrait.el, box);
  parent.append(screen.el);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let index = -1;
  let typing = 0;
  let fullText = '';
  let textNode: Text | null = null;
  let closed = false;

  function stopTyping() {
    clearInterval(typing);
    typing = 0;
    if (textNode) textNode.data = fullText;
    box.classList.remove('typing');
  }

  function show(i: number) {
    stopTyping();
    index = i;
    const line = lines[i];
    if (!line) { close(); onDone(); return; }
    portrait.show(cropped(portraits[line.face]));
    fullText = line.text;
    textNode = document.createTextNode('');
    body.replaceChildren(h('p', { class: 'dialog-text' }, textNode));
    if (reduce.matches) { textNode.data = fullText; return; }
    let shown = 0;
    box.classList.add('typing');
    typing = window.setInterval(() => {
      shown++;
      textNode!.data = fullText.slice(0, shown);
      if (shown >= fullText.length) stopTyping();
    }, TYPE_MS);
  }

  /** 글자가 나오는 중이면 먼저 문장을 다 보여 주고, 아니면 다음 대사로 */
  function proceed() {
    if (typing) stopTyping();
    else show(index + 1);
  }

  const onClick = (e: Event) => { e.stopPropagation(); proceed(); };
  const onKey = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    // 대화 중에는 레벨 화면의 키(기보 넘기기 등)가 먹지 않게 한다.
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); proceed(); }
  };
  screen.el.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey, true);

  function close() {
    if (closed) return;
    closed = true;
    stopTyping();
    screen.dispose();
    window.removeEventListener('keydown', onKey, true);
    screen.el.remove();
  }

  show(0);
  return close;
}
