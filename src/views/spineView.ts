// 나누기 화면: 덩어리 하나가 등뼈 한 줄이고, 뼈 하나가 1이다. 뼈 사이를 누르면 끊고, 덜어 낼 수 있는 판에서는 뼈를 누르면 거기부터 오른쪽을 치운다.
import sheetUrl from '../assets/spine/spine.webp';
import { heaps, type HeapsMove, type HeapsParams, type HeapsState } from '../families/heaps';
import { inkBone, type BoneLook } from '../ui/boneDots';
import { h } from '../ui/dom';
import { dotGrid } from '../ui/side/grid';
import type { BoardView, ViewOptions } from './types';

/** 시트에서 T3부터 T12까지의 [왼쪽, 너비, 높이, 몸통의 왼쪽] */
const BONES = [[0, 174, 234, 27], [176, 185, 281, 43], [363, 194, 283, 59], [559, 202, 248, 70], [763, 202, 217, 72],
  [967, 178, 219, 52], [1147, 168, 225, 44], [1317, 154, 217, 29], [1473, 144, 215, 23], [1619, 122, 212, 1]] as const;
/** 시트에서 몸통의 너비와, 돌기 끝까지의 높이(돌기가 가장 긴 뼈 몇 개는 조금 넘친다) */
const BODY = 96, TALL = 244;
/** 아래는 뼈 하나의 폭에 대한 비율이다. 나뉜 조각 사이의 틈, 이웃한 조각이 어긋나는 높이, 한 줄이 차지하는 높이 */
const GAP = .75, SHIFT = .32, LINE = 3.1;
/** 밝은 판의 너덜너덜한 가장자리를 비켜 두는 점 */
const EDGE = 27;

export function createSpineView(p: HeapsParams): BoardView {
  const canvas = h('canvas', { class: 'spine-canvas', width: 1, height: 1, 'aria-hidden': 'true' }), hits = h('div', { class: 'spine-hits' });
  const el = h('div', { class: 'spine-view', role: 'img', 'aria-label': `뼈가 모두 ${p.heaps.reduce((a, b) => a + b, 0)}개인 등뼈. 뼈 사이를 누르면 나뉩니다.` }, canvas, hits);
  const image = new Image(), longest = Math.max(...p.heaps);
  const theme = getComputedStyle(document.documentElement);
  const rgb = (name: string): [number, number, number] => { const n = parseInt(theme.getPropertyValue(name).trim().slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const light = rgb('--light'), ink = rgb('--ink');
  let state: HeapsState | null = null, options: ViewOptions = { interactive: false }, over: HeapsMove | null = null;
  /** 캔버스의 크기와 뼈 하나의 폭(점), 점 하나의 CSS 픽셀 */
  let width = 0, height = 0, pitch = 0, dot = 1, disposed = false;
  const cache = new Map<string, HTMLCanvasElement>();
  const scale = () => (pitch - 1) / BODY;

  /** 실제 척추의 순서를 따른다. 머리 쪽이 오른쪽이다. 줄마다 조금 다른 데서 시작해 똑같은 줄이 겹치지 않게 한다 */
  const kind = (row: number, k: number) => Math.max(0, BONES.length - 1 - Math.min(2 * row, Math.max(0, BONES.length - longest)) - k);
  function bone(i: number, look: BoneLook) {
    const key = `${i} ${look}`, old = cache.get(key);
    if (old) return old;
    const [x, w, high] = BONES[i], one = h('canvas', { width: Math.round(w * scale()), height: Math.round(high * scale()) }), context = one.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, x, 0, w, high, 0, 0, one.width, one.height);
    const pixels = context.getImageData(0, 0, one.width, one.height);
    inkBone(pixels.data, one.width, look, light, ink);
    context.putImageData(pixels, 0, 0);
    cache.set(key, one);
    return one;
  }

  /** 조각마다의 왼쪽 위(점). 나뉜 조각은 처음의 줄 안에서 벌어지고, 이웃끼리 높이가 어긋난다 */
  function places(): { x: number; y: number }[] {
    const s = state!, tall = TALL * scale(), lines = p.heaps.length, step = Math.min(LINE * pitch, (height - 2 * EDGE) / lines), first = (height - step * (lines - 1) - tall) / 2;
    const out: { x: number; y: number }[] = [];
    p.heaps.forEach((_, row) => {
      const mine = s.lay.flatMap((l, i) => (l.row === row ? [i] : [])), bones = mine.reduce((sum, i) => sum + s.heaps[i], 0);
      const gap = mine.length > 1 ? Math.min(Math.round(pitch * GAP), Math.floor((width - 2 * EDGE - bones * pitch) / (mine.length - 1))) : 0;
      let x = Math.round((width - bones * pitch - gap * (mine.length - 1)) / 2);
      for (const i of mine) { out[i] = { x, y: Math.round(first + step * row + s.lay[i].level * SHIFT * pitch) }; x += s.heaps[i] * pitch + gap; }
    });
    return out;
  }
  function paint() {
    if (!state || !width) return;
    const context = canvas.getContext('2d')!, at = places();
    context.clearRect(0, 0, width, height);
    state.heaps.forEach((n, i) => {
      const aim = over?.heap === i ? over : null;
      for (let k = 0; k < n; k++) {
        const b = kind(state!.lay[i].row, state!.lay[i].from + k), apart = aim && !aim.take ? (k < aim.at ? -2 : 2) : 0; // 끊을 자리를 가리키면 살짝 벌어진다
        context.drawImage(bone(b, aim?.take && k >= aim.at ? 'ghost' : 'solid'), at[i].x + k * pitch - Math.round(BONES[b][3] * scale()) + apart, at[i].y);
      }
    });
  }
  function aim() {
    if (!state || !width) return;
    const at = places(), high = TALL * scale() * .7;
    // 뼈 사이가 뼈보다 위에 오게 나중에 넣는다
    const live = options.interactive ? heaps.moves(state).sort((a, b) => Number(b.take) - Number(a.take)) : [], reach = p.unequal ? pitch / 2 : pitch * .22;
    hits.replaceChildren(...live.map((m) => {
      const x = at[m.heap].x + m.at * pitch, hit = h('div', { class: 'spine-hit' });
      Object.assign(hit.style, { left: `${(m.take ? x : x - reach) * dot}px`, top: `${(at[m.heap].y - 4) * dot}px`, width: `${(m.take ? pitch : 2 * reach) * dot}px`, height: `${(high + 4) * dot}px` });
      hit.addEventListener('pointerenter', () => { over = m; paint(); });
      hit.addEventListener('pointerleave', () => { over = null; paint(); });
      hit.addEventListener('click', () => options.onMove?.(m));
      return hit;
    }));
  }
  /** 점을 레벨 화면의 눈금에 맞춘다 */
  function resize() {
    if (disposed || !image.naturalWidth || !el.getClientRects().length) return;
    const grid = dotGrid(), b = grid.box(el), at = el.getBoundingClientRect();
    dot = grid.dot;
    if (b.x1 - b.x0 !== width || b.y1 - b.y0 !== height) {
      width = canvas.width = b.x1 - b.x0; height = canvas.height = b.y1 - b.y0;
      // 가장 긴 줄이 잘게 나뉘어도 들어가게 잡는다
      pitch = Math.max(8, Math.floor(Math.min(width / 9, (height - 2 * EDGE) / (LINE * p.heaps.length), (width - 2 * EDGE - 7 * (Math.ceil(.7 * longest) - 1)) / longest)));
      cache.clear();
    }
    for (const node of [canvas, hits]) Object.assign(node.style, { width: `${width * dot}px`, height: `${height * dot}px`, left: `${grid.left + b.x0 * dot - at.left}px`, top: `${grid.top + b.y0 * dot - at.top}px` });
    aim(); paint();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  window.addEventListener('resize', resize);
  image.addEventListener('load', resize, { once: true });
  image.addEventListener('error', () => { if (!disposed) el.append(h('p', { role: 'alert' }, '뼈를 불러오지 못했습니다. 페이지를 새로고침해 주세요.')); }, { once: true });
  image.src = sheetUrl;

  return {
    el,
    update(raw, opts) { state = raw as HeapsState; options = opts; over = null; aim(); paint(); },
    dispose() { disposed = true; observer.disconnect(); window.removeEventListener('resize', resize); },
  };
}
