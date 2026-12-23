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
  const demo = createKingDemo((direction) => {
    if (direction === 'n') {
      if (progress.get().prologueSeen) go('level-' + continueTarget());
      else closeEyes(() => go('prologue')); // 눈을 감으면 꿈(프롤로그)이 시작된다
    }
    else if (direction === 'e') go('contents');
    else if (direction === 'w') go('options');
    // 남쪽 게임 종료는 Electron 연결 전까지 이동 연출만 표시한다.
    else return false;
    return true;
  }, { n: progress.get().prologueSeen ? ui.continue : ui.newGame }, // 아직 프롤로그를 안 봤으면(처음·초기화 뒤) 새 게임
  // 게임 안(레벨·프롤로그)으로 가는 북쪽은 킹이 움직이기 시작할 때부터 게임 음악으로 넘긴다.
  (direction) => { if (direction === 'n') music.toGame(); });

  const el = h('div', { class: 'screen title-screen' },
    h('div', { class: 'runhead' }, h('span', { class: 'it' }, `v${__APP_VERSION__}`), h('div', { class: 'title-tools' })),
    h('div', { class: 'title-text' },
      // 'Higher-Order'가 하이픈에서 끊기지 않도록 첫 단어를 묶는다
      h('h1', {}, h('span', { class: 'nowrap' }, ui.title.split(' ')[0]), ' ' + ui.title.split(' ').slice(1).join(' ')),
      h('p', { class: 'subtitle' }, ui.subtitle),
    ),
    h('figure', { class: 'title-board' }, demo.el),
  );
  return { el, dispose() { demo.dispose(); clearEyelids(); } };
}
