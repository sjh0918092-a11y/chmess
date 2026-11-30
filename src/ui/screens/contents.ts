import type { Screen } from '../../app';
import { go } from '../../app';
import { chapterTitles, levelTexts } from '../../content/ko/levels';
import { ui } from '../../content/ko/ui';
import { chapters, levels, levelById, levelCode } from '../../levels/levels';
import { progress } from '../../store/progress';
import { h, stars } from '../dom';
import { isUnlocked, isChapterUnlocked, isChapterComplete } from '../../levels/progression';
import { principleCard } from '../principleCard';

export function contentsScreen(): Screen {
  const list = h('div', { class: 'chapters' });
  chapters.forEach((ch, ci) => {
    const gateway = ch.unlockAfter ? levelById(ch.unlockAfter) : undefined;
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
        open ? (p.cleared ? stars(p.stars) : h('span', { class: 'tag' }, '·')) : h('span', { class: 'tag' }, ui.locked),
      );
    });
    list.append(h('section', { class: 'chapter' },
      h('h2', {}, h('span', { class: 'ch-num' }, `${ci + 1}장`), ' ', chapterTitles[ch.id] ?? ch.id),
      !isChapterUnlocked(ch) && gateway ? h('p', { class: 'chapter-note' },
        ui.chapterRequirement(levelCode(gateway), levelTexts[gateway.id].name)) : null,
      ...rows,
      ch.principle && isChapterComplete(ch) ? h('details', { class: 'chapter-card' },
        h('summary', {}, ui.principleCard), principleCard(ch.principle)) : null,
    ));
  });

  const el = h('div', { class: 'screen page' },
    h('div', { class: 'runhead' }, h('span', { class: 'it' }, ui.title), h('span', {}, '')),
    h('nav', { class: 'topnav' }, h('button', { class: 'link', onclick: () => go('') }, '← ' + ui.back), h('span', {})),
    h('h1', { class: 'page-title' }, ui.contents),
    list,
  );
  return { el };
}
