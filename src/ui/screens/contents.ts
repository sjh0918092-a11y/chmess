import type { Screen } from '../../app';
import { go } from '../../app';
import { chapterTitles, levelTexts } from '../../content/ko/levels';
import { ui } from '../../content/ko/ui';
import { chapters, levels } from '../../levels/levels';
import { progress } from '../../store/progress';
import { h } from '../dom';
import { isUnlocked, isChapterUnlocked, truth } from '../../levels/progression';
import { truthBadge } from '../soul';

export function contentsScreen(): Screen {
  const list = h('div', { class: 'chapters' });
  chapters.forEach((ch, ci) => {
    const rows = levels.filter((l) => l.chapter === ch.id).map((lv, li) => {
      const open = isUnlocked(lv);
      const p = progress.level(lv.id);
      return h('button', {
        class: `level-row${open ? '' : ' locked'}${p.cleared ? ' done' : ''}`,
        disabled: !open,
        onclick: () => go('level-' + lv.id),
      },
        h('span', { class: 'num' }, ui.levelLabel(ci + 1, li + 1)),
        h('span', { class: 'name' }, levelTexts[lv.id]?.name ?? lv.id),
        h('span', { class: 'leader', 'aria-hidden': 'true' }),
        open ? h('span', { class: 'tag' }, p.cleared ? ui.cleared : '·') : h('span', { class: 'tag' }, ui.locked),
      );
    });
    list.append(h('section', { class: 'chapter' },
      h('h2', {}, h('span', { class: 'ch-num' }, `${ci + 1}장`), ' ', chapterTitles[ch.id] ?? ch.id,
        // 잠긴 장은 필요한 진리만 눈 아이콘으로 적는다
        !isChapterUnlocked(ch) && ch.truth ? truthBadge(ch.truth, { label: ui.chapterRequirement(ch.truth) }) : null),
      ...rows,
    ));
  });

  const t = truth();
  const el = h('div', { class: 'screen page' },
    h('div', { class: 'runhead' }, h('span', { class: 'it' }, ui.title), h('span', {}, '')),
    h('nav', { class: 'topnav' }, h('button', { class: 'link', onclick: () => go('') }, '← ' + ui.back), h('span', {})),
    h('h1', { class: 'page-title' }, ui.contents, t > 0 ? truthBadge(t, { label: ui.truth(t) }) : null),
    list,
  );
  return { el };
}
