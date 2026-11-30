import { decode } from '../content/codec';
import principles from '../content/ko/principles.json?encoded';
import { ui } from '../content/ko/ui';
import { h } from './dom';

export function principleCard(id: string): HTMLElement {
  const [title, ...paragraphs] = decode(principles[id]).split('\n\n');
  return h('section', { class: 'principle-card' },
    h('p', { class: 'kicker' }, ui.principleCard), h('h3', {}, title),
    ...paragraphs.map((p) => h('p', {}, p)));
}
