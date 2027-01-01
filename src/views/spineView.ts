// 나누기 화면: 덩어리 하나가 등뼈 한 줄이고, 뼈 하나가 1이다. 뼈 사이를 누르면 끊고, 덜어 낼 수 있는 판에서는 뼈를 누르면 거기부터 오른쪽을 치운다.
import sheetUrl from '../assets/spine/spine.webp';
import { heaps, type HeapsMove, type HeapsParams, type HeapsState } from '../families/heaps';
import { BAYER, inkBone, type BoneLook } from '../ui/boneDots';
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
/** 움직임은 초당 30장이다. 끊으면 딱 벌어져 HOLD장 멈췄다가 MOVE장 동안 제자리로 가고, 치운 뼈는 SLIP장 동안 오른쪽으로 빠지며 점으로 흩어진다 */
const FRAME_MS = 1000 / 30, HOLD = 5, MOVE = 13, SLIP = 14;
const slide = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** 뼈의 번호에서 줄 하나가 차지하는 수 */
const ROW = 100;
interface Spot { x: number; y: number; heap: number; k: number }
/** cut은 끊긴 자리 바로 오른쪽 뼈, broken은 끊기기 전 그 조각의 뼈 모두 */
interface Motion { start: number; from: Map<number, Spot>; cut: number; broken: Set<number> }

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
  let motion: Motion | null = null, frame = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const cache = new Map<string, HTMLCanvasElement>();
  const scale = () => (pitch - 1) / BODY;

  /** 실제 척추의 순서를 따른다. 머리 쪽이 오른쪽이다. 줄마다 조금 다른 데서 시작해 똑같은 줄이 겹치지 않게 한다 */
  const kind = (row: number, k: number) => Math.max(0, BONES.length - 1 - Math.min(2 * row, Math.max(0, BONES.length - longest)) - k);
  /** fade는 16점 가운데 흩어진 점의 수 */
  function bone(i: number, look: BoneLook, fade: number) {
    const key = `${i} ${look} ${fade}`, old = cache.get(key);
    if (old) return old;
    const [x, w, high] = BONES[i], one = h('canvas', { width: Math.round(w * scale()), height: Math.round(high * scale()) }), context = one.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, x, 0, w, high, 0, 0, one.width, one.height);
    const pixels = context.getImageData(0, 0, one.width, one.height);
    inkBone(pixels.data, one.width, look, light, ink);
    // 명암의 점무늬와 어긋나게 지운다. 같은 순서로 지우면 밝은 점부터 없어져 시커메진다
    for (let p = 0; fade && p * 4 < pixels.data.length; p++) { const px = p % one.width, py = (p - px) / one.width; if (BAYER[(py + 1 & 3) * 4 + (px + 2 & 3)] < fade) pixels.data[p * 4 + 3] = 0; }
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
  /** 남은 뼈마다의 자리. 번호는 처음의 줄과 그 왼쪽에서 몇 번째인지로 매기고, 나뉘어도 바뀌지 않는다 */
  function bones(): Map<number, Spot> {
    const out = new Map<number, Spot>(), at = places();
    state!.heaps.forEach((n, heap) => { const { row, from } = state!.lay[heap]; for (let k = 0; k < n; k++) out.set(row * ROW + from + k, { x: at[heap].x + k * pitch, y: at[heap].y, heap, k }); });
    return out;
  }
  /** 움직이는 중에 뼈 하나가 지금 있는 자리. to가 없으면 치운 뼈다 */
  function between(id: number, to: Spot | undefined, m: Motion, t: number): Spot & { fade: number } {
    const from = m.from.get(id)!;
    if (!to) return { ...from, x: from.x + Math.round(slide(t / SLIP) * pitch * .6), fade: Math.ceil(16 * Math.max(0, Math.min(1, (t - SLIP / 2) / (SLIP / 2)))) };
    const kick = m.broken.has(id) ? (id < m.cut ? -1 : 1) * (t < 1 ? 3 : 5) : 0;
    const go = slide((t - HOLD) / MOVE);
    // 내려가는 조각은 밀려나기보다 먼저 떨어져 닿는다
    const drop = to.y > from.y ? Math.min(1, Math.max(0, (t - HOLD) / (MOVE * .6)) ** 2) : go;
    return { ...to, x: Math.round(from.x + kick + (to.x - from.x - kick) * go), y: Math.round(from.y + (to.y - from.y) * drop), fade: 0 };
  }
  const elapsed = () => (motion ? Math.floor((performance.now() - motion.start) / FRAME_MS) : 0);
  /** 지금 보이는 자리. 움직이는 중에 다음 수가 오면 여기서부터 다시 움직인다 */
  function seen(): Map<number, Spot> {
    const to = bones();
    return motion ? new Map([...to].map(([id, spot]) => [id, between(id, spot, motion!, elapsed())])) : to;
  }
  function paint() {
    cancelAnimationFrame(frame); frame = 0;
    if (!state || !width || disposed) return;
    const t = elapsed();
    if (motion && t >= HOLD + MOVE) { motion = null; aim(); }
    const context = canvas.getContext('2d')!, to = bones(), m = motion;
    context.clearRect(0, 0, width, height);
    for (const id of [...new Set([...to.keys(), ...(m?.from.keys() ?? [])])].sort((a, b) => a - b)) {
      const spot = m ? between(id, to.get(id), m, t) : { ...to.get(id)!, fade: 0 };
      if (spot.fade >= 16) continue;
      const pointed = !m && over?.heap === spot.heap ? over : null, apart = pointed && !pointed.take ? (spot.k < pointed.at ? -2 : 2) : 0; // 끊을 자리를 가리키면 살짝 벌어진다
      const b = kind(Math.floor(id / ROW), id % ROW);
      context.drawImage(bone(b, pointed?.take && spot.k >= pointed.at ? 'ghost' : 'solid', spot.fade), spot.x - Math.round(BONES[b][3] * scale()) + apart, spot.y);
    }
    if (m) frame = requestAnimationFrame(paint);
  }
  /** 방금 둔 수를 움직임으로 보여 준다. from은 두기 전에 보이던 자리다 */
  function move(from: Map<number, Spot>, before: HeapsState) {
    const after = state!, first = after.last[0], split = after.last.length === 2;
    if (!split) { motion = { start: performance.now(), from, cut: 0, broken: new Set() }; return; }
    const { row, from: left } = before.lay[first], n = before.heaps[first];
    motion = { start: performance.now(), from, cut: row * ROW + left + after.heaps[first], broken: new Set(Array.from({ length: n }, (_, k) => row * ROW + left + k)) };
  }
  function aim() {
    if (!state || !width) return;
    const at = places(), high = TALL * scale() * .7;
    // 뼈 사이가 뼈보다 위에 오게 나중에 넣는다
    const live = options.interactive && !motion ? heaps.moves(state).sort((a, b) => Number(b.take) - Number(a.take)) : [], reach = p.unequal ? pitch / 2 : pitch * .22;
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
      cache.clear(); motion = null;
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
    update(raw, opts) {
      const next = raw as HeapsState, old = state;
      options = opts; over = null;
      // 상대가 생각하는 중으로 바뀌는 것처럼 판이 같은 갱신은 움직임을 끊지 않는다
      if (next !== old) {
        const from = old && opts.animate && !reduce.matches && width ? seen() : null;
        state = next; motion = null;
        if (from) move(from, old!);
      }
      aim(); paint();
    },
    endingTime: () => (motion ? (HOLD + MOVE) * FRAME_MS : 0),
    dispose() { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('resize', resize); },
  };
}
