// 프롤로그: 메인에서 눈을 감으면 검은 화면에 글이 한 줄씩 쌓이고, 끝나면 악마가 깜빡이며 잠깐 나온 뒤 레벨에서 눈을 뜬다.
// 클릭·Enter·Space로 넘기고, 건너뛰기는 바로 레벨로 간다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { prologue } from '../../content/ko/prologue';
import { ui } from '../../content/ko/ui';
import { progress } from '../../store/progress';
import { h } from '../dom';
import { openEyes } from '../eyelids';
import { createVirtualScreen } from '../virtualScreen';
import { createWingedHeart } from '../wingedHeart';
import { continueTarget } from './title';

const TYPE_MS = 35;
/** 마지막 글 다음의 장면 [악마가 보이는가, 지속 시간(ms)]. 번쩍임은 두 번뿐이다(광과민성 배려). */
const FLASH: [boolean, number][] = [[false, 350], [true, 100], [false, 200], [true, 1000]];
/** 동작 줄이기 설정에서는 깜빡이지 않고 한 번만 보여 준다. */
const FLASH_REDUCED: [boolean, number][] = [[true, 1200]];

export function prologueScreen(): Screen {
  const lines = h('div', { class: 'prologue-lines', 'aria-live': 'polite' });
  const next = h('span', { class: 'prologue-next', 'aria-hidden': 'true' }, '▼');
  const skip = h('button', { class: 'link', type: 'button', onclick: () => finish() }, ui.skip);
  const tools = h('div', { class: 'prologue-tools' }, skip);
  const demon = createVirtualScreen('prologue-demon');
  demon.el.hidden = true;
  const el = h('div', { class: 'screen prologue-screen' },
    h('div', { class: 'prologue-text' }, lines, next), tools, demon.el);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let index = -1;
  let typing = 0;
  let timer = 0;
  let fullText = '';
  let textNode: Text | null = null;
  let flashing = false;
  let disposed = false;

  // 글을 읽는 동안 미리 불러 둔다. 못 불러오면 악마 없이 레벨로 간다.
  let heart: Awaited<ReturnType<typeof createWingedHeart>> | null = null;
  const ready = createWingedHeart().then((body) => {
    if (disposed) { body.destroy(); return; }
    heart = body;
    demon.stage.append(body.el);
  }).catch((error) => console.error('악마 그림을 불러오지 못했습니다.', error));

  function stopTyping() {
    clearInterval(typing);
    typing = 0;
    if (textNode) textNode.data = fullText;
    el.classList.remove('typing');
  }

  function show(i: number) {
    index = i;
    fullText = prologue[i];
    textNode = document.createTextNode('');
    lines.append(h('p', {}, textNode));
    if (reduce.matches) { textNode.data = fullText; return; }
    let shown = 0;
    el.classList.add('typing');
    typing = window.setInterval(() => {
      shown++;
      textNode!.data = fullText.slice(0, shown);
      if (shown >= fullText.length) stopTyping();
    }, TYPE_MS);
  }

  /** 글을 지우고 악마를 잠깐 보여 준 뒤 레벨로 */
  async function flash() {
    flashing = true;
    el.classList.add('flashing');
    await ready;
    if (disposed) return;
    if (!heart) { finish(); return; }
    const steps = reduce.matches ? FLASH_REDUCED : FLASH;
    heart.play();
    const step = (i: number) => {
      if (i === steps.length) { finish(); return; }
      demon.el.hidden = !steps[i][0];
      timer = window.setTimeout(() => step(i + 1), steps[i][1]);
    };
    step(0);
  }

  function finish() {
    progress.markPrologueSeen();
    openEyes(); // 감은 상태에서 시작하므로 화면이 바뀌는 것은 보이지 않는다
    go('level-' + continueTarget());
  }

  /** 글자가 나오는 중이면 먼저 문장을 다 보여 주고, 아니면 다음 줄로 */
  function proceed() {
    if (flashing) return;
    if (typing) stopTyping();
    else if (index + 1 < prologue.length) show(index + 1);
    else void flash();
  }

  el.addEventListener('click', (e) => { if (!tools.contains(e.target as Node)) proceed(); });
  const onKey = (e: KeyboardEvent) => {
    if (e.isComposing || e.repeat) return;
    if (tools.contains(e.target as Node)) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); proceed(); }
  };
  window.addEventListener('keydown', onKey);

  show(0);
  return {
    el,
    dispose() {
      disposed = true;
      stopTyping();
      clearTimeout(timer);
      heart?.destroy();
      demon.dispose();
      window.removeEventListener('keydown', onKey);
    },
  };
}
