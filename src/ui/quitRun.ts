// 런 포기: 누르면 쇠 콘솔이 내려와 한 번 더 묻는다. 포기하면 런을 지우고 메인으로 간다. 기보는 남는다.
import { go } from '../app';
import { runUi } from '../content/ko/run';
import { ui } from '../content/ko/ui';
import { run } from '../run/run';
import { MENU_DIM, createConsole, type Console } from './console/console';
import { h } from './dom';

export function createQuit(): Console {
  const box: Console = createConsole({
    from: 'top', label: runUi.quitAsk, dim: MENU_DIM, onCancel: () => box.close(),
    keys: h('div', {},
      h('button', { type: 'button', onclick: () => box.close() }, ui.cancel),
      h('button', { type: 'button', onclick: () => box.close(() => { run.reset(); go(''); }) }, runUi.quitDo)),
  });
  return box;
}
