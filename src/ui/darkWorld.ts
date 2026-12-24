// 어둠(감은 눈 속): 도전하는 동안 화면의 명암을 뒤집는다. 바탕은 먹색, 글자와 선은 초록이 된다.
// 그림마다 색을 다시 칠하지 않고, 화면 전체를 덮은 투명한 막(backdrop-filter)이 뒤의 색을 바꾼다.
// 막은 눈꺼풀과 GAME OVER보다 아래에 있어(z-index) 둘의 검은색은 그대로다.
import { h } from './dom';

type Rgb = readonly [number, number, number];
/** main.css의 --ink, --bg, --light */
const INK: Rgb = [0x11, 0x19, 0x0e], BG: Rgb = [0x87, 0xa4, 0x51], LIGHT: Rgb = [0xd8, 0xe6, 0xad];

/** 색 성분 하나(0~255)를 뒤집는다. 먹색↔바탕색을 맞바꾸고, 밝은색(흰 기물의 속)은 그대로 둔다. */
export function darken(value: number, channel: 0 | 1 | 2): number {
  const ink = INK[channel], bg = BG[channel], light = LIGHT[channel];
  if (value <= ink) return bg;
  if (value <= bg) return bg + ink - value;
  if (value >= light) return light;
  return ink + (light - ink) * (value - bg) / (light - bg);
}

const FILTER_ID = 'dark-world-filter';
const SVG = 'http://www.w3.org/2000/svg';

function createFilter(): SVGSVGElement {
  const make = (name: string, attrs: Record<string, string>, ...children: SVGElement[]) => {
    const node = document.createElementNS(SVG, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    node.append(...children);
    return node;
  };
  const table = (channel: 0 | 1 | 2) =>
    Array.from({ length: 256 }, (_, v) => (darken(v, channel) / 255).toFixed(4)).join(' ');
  return make('svg', { width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute' },
    make('filter', { id: FILTER_ID, x: '0', y: '0', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB' },
      make('feComponentTransfer', {},
        make('feFuncR', { type: 'table', tableValues: table(0) }),
        make('feFuncG', { type: 'table', tableValues: table(1) }),
        make('feFuncB', { type: 'table', tableValues: table(2) })))) as SVGSVGElement;
}

let veil: HTMLElement | null = null;

export function setDarkWorld(on: boolean) {
  if (on === !!veil) return;
  document.documentElement.classList.toggle('dark-world', on);
  if (!on) { veil!.remove(); veil = null; return; }
  veil = h('div', { class: 'dark-veil', 'aria-hidden': 'true' });
  veil.append(createFilter());
  veil.style.backdropFilter = `url(#${FILTER_ID})`;
  document.body.append(veil);
}
