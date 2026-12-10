// 레벨 화면 위에 띄우는 라플라스 대화. 프롤로그와 같은 640×360 가상 화면·대화창을 쓰고,
// 스탠딩 대신 초상화를 대화창 왼쪽의 테두리 창(얼굴창) 안에 넣는다. 초상화는 좌우반전해 대화창 쪽을 보게 하고,
// 머리 위에 여백을 두어 창 아래 끝에서 목이 잘리게 한다(창 크기와 여백은 CSS).
// 화면을 어둡게 덮지 않아 판은 보이지만, 대사가 떠 있는 동안에는 판과 버튼을 누를 수 없다.
import { speaker } from '../content/ko/prologue';
import type { TalkLine, TalkTarget } from '../content/ko/talks';
import { ui } from '../content/ko/ui';
import { h } from './dom';
import { portraits } from './laplace';
import { createSprite } from './sprite';
import { createVirtualScreen } from './virtualScreen';

const TYPE_MS = 35;
/** 암전·밝아지기 시간(ms). CSS의 .talk-dim transition과 같게 */
const FADE_MS = 1500;
/** 대화창을 종이보다 양옆으로 넓히는 폭(실제 화면 CSS px). 종이와 오른쪽 칸 사이 간격(44px)보다 작아야 도전 버튼을 가리지 않는다. */
const FRAME_OUTSET = 16;

/**
 * 대사를 차례로 보여 주고, 마지막 대사를 넘기면 끝난다. 돌려준 함수로 중간에 닫을 수 있다.
 * 대사에 target이 있으면 targets에서 그 요소를 찾아 점선 테두리로 짚는다.
 */
export function showTalk(parent: HTMLElement, lines: TalkLine[], onDone: () => void,
  targets: Partial<Record<TalkTarget, Element | null>> = {}, frame?: Element,
  options: { endDark?: boolean } = {}): () => void {
  const screen = createVirtualScreen('talk-overlay');
  const portrait = createSprite('talk-portrait', ui.laplace);
  const name = h('p', { class: 'dialog-name' }, speaker);
  const body = h('div', { class: 'dialog-body', 'aria-live': 'polite' });
  const next = h('span', { class: 'dialog-next', 'aria-hidden': 'true' }, '▼');
  const box = h('section', { class: 'dialog-box waiting' }, name, body, next);
  const face = h('div', { class: 'talk-face' }, portrait.el);
  // 얼굴 칸과 대사 칸을 한 창(테두리·그림자 하나)에 나란히 넣는다.
  const win = h('div', { class: 'talk-window' }, face, box);
  screen.stage.append(win);
  // 암전 막: 가상 화면 뒤, 실제 화면 전체를 덮는다. 대사에 dark가 붙은 동안 켜 둔다.
  const dim = h('div', { class: 'talk-dim', 'aria-hidden': 'true' });
  screen.el.prepend(dim);
  parent.append(screen.el);
  // frame(종이)을 주면 대화창을 종이보다 양옆으로 FRAME_OUTSET만큼 넓게 둔다.
  // 종이는 반응형 레이아웃이라 실제 화면 좌표를 가상 좌표로 바꿔 넣는다.
  let frameRequest = 0;
  function alignToFrame() {
    frameRequest = 0;
    const r = frame?.getBoundingClientRect();
    if (!r || !r.width) { win.style.left = win.style.right = ''; return; }
    const stage = screen.stage.getBoundingClientRect();
    const unit = stage.width / screen.stage.offsetWidth; // 가상 1px의 CSS 폭
    const left = (r.left - FRAME_OUTSET - stage.left) / unit;
    const right = (r.right + FRAME_OUTSET - stage.left) / unit;
    win.style.left = `${left}px`;
    win.style.right = `${screen.stage.offsetWidth - right}px`;
  }
  // 가상 화면이 먼저 배율을 다시 잡은 다음 프레임에 맞춘다.
  const realign = () => { if (!frameRequest) frameRequest = requestAnimationFrame(() => { frameRequest = requestAnimationFrame(alignToFrame); }); };
  // 화면이 막 만들어지는 중이면 종이가 아직 배치 전이므로 다음 프레임에도 한 번 더 맞춘다.
  if (frame) { alignToFrame(); realign(); window.addEventListener('resize', realign); }
  // 짚는 요소에 직접 점선 테두리(outline)를 씌운다.
  let pointed: Element | null = null;
  function point(el: Element | null) {
    pointed?.classList.remove('talk-target');
    pointed = el;
    pointed?.classList.add('talk-target');
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let index = -1;
  let typing = 0;
  let fullText = '';
  let textNode: Text | null = null;
  let closed = false;
  let dark = false;
  let fading = 0;

  function stopTyping() {
    clearInterval(typing);
    typing = 0;
    if (textNode) textNode.data = fullText;
    box.classList.remove('typing');
  }

  /** 어두워지거나 밝아지는 동안은 대화창을 숨기고 입력을 받지 않는다. 끝나면 then */
  function fade(toDark: boolean, then: () => void) {
    dark = toDark;
    win.style.visibility = 'hidden';
    dim.classList.toggle('on', dark);
    fading = window.setTimeout(() => { fading = 0; win.style.visibility = ''; then(); }, reduce.matches ? 0 : FADE_MS);
  }

  function show(i: number) {
    stopTyping();
    index = i;
    const line = lines[i];
    if (!line) {
      // endDark면 어두운 채로 끝낸다(다음 화면이 검은 바탕을 이어받는다)
      if (dark && !options.endDark) fade(false, () => { close(); onDone(); });
      else { close(); onDone(); }
      return;
    }
    if (!!line.dark !== dark) { fade(!!line.dark, () => show(i)); return; }
    portrait.show(portraits[line.face]);
    point(line.target ? targets[line.target] ?? null : null);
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
    if (fading) return;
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
    clearTimeout(fading);
    screen.dispose();
    window.removeEventListener('resize', realign);
    cancelAnimationFrame(frameRequest);
    window.removeEventListener('keydown', onKey, true);
    screen.el.remove();
    point(null);
  }

  show(0);
  return close;
}
