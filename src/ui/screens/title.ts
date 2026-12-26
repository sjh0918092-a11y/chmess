import type { Screen } from '../../app';
import { go } from '../../app';
import { ui } from '../../content/ko/ui';
import { levels } from '../../levels/levels';
import { progress } from '../../store/progress';
import { createKingDemo } from '../kingDemo';
import { h } from '../dom';
import { clearEyelids, closeEyes } from '../eyelids';
import { isUnlocked } from '../../levels/progression';
import { music } from '../music';

export function continueTarget(): string {
  const last = levels.find((l) => l.id === progress.get().lastLevel);
  if (last && isUnlocked(last) && !progress.level(last.id).cleared) return last.id;
  const firstOpen = levels.find((l) => isUnlocked(l) && !progress.level(l.id).cleared);
  const open = levels.filter(isUnlocked);
  return (firstOpen ?? open[open.length - 1] ?? levels[0]).id;
}

export function titleScreen(): Screen {
  // 줄 너비가 아니라 글자 너비를 재도록 안쪽에 묶는다. 사진은 이 자리를 비켜 흩어진다
  const text = h('div', { class: 'title-words' },
    // 'Higher-Order'가 하이픈에서 끊기지 않도록 첫 단어를 묶는다
    h('h1', {}, h('span', { class: 'nowrap' }, ui.title.split(' ')[0]), ' ' + ui.title.split(' ').slice(1).join(' ')),
    h('p', { class: 'subtitle' }, ui.subtitle),
  );
  const demo = createKingDemo(text, (menu) => {
    if (menu === 'start') {
      if (progress.get().prologueSeen) go('level-' + continueTarget());
      else closeEyes(() => go('prologue')); // 눈을 감으면 꿈(프롤로그)이 시작된다
    }
    else if (menu === 'contents') go('contents');
    else if (menu === 'options') go('options');
    // 게임 종료는 Electron 연결 전까지 이동 연출만 표시한다.
    else return false;
    return true;
  }, { start: progress.get().prologueSeen ? ui.continue : ui.newGame }, // 아직 프롤로그를 안 봤으면(처음·초기화 뒤) 새 게임
  // 게임 안(레벨·프롤로그)으로 가는 칸은 킹이 움직이기 시작할 때부터 게임 음악으로 넘긴다.
  (menu) => { if (menu === 'start') music.toGame(); });

  const el = h('div', { class: 'screen title-screen' },
    h('div', { class: 'runhead' }, h('span', { class: 'it' }, `v${__APP_VERSION__}`), h('div', { class: 'title-tools' })),
    h('div', { class: 'title-text' }, text),
    demo.el,
  );
  return { el, dispose() { demo.dispose(); clearEyelids(); } };
}
