// 레벨 화면의 양옆: 왼쪽은 체크 철판에 물린 규칙 종이, 오른쪽은 수순이 종이테이프로 찍혀 나오는 기록기와 도전 단추.
// 글과 버튼은 보통의 요소 그대로 두고, 그 자리를 재서 뒤에 물건을 그린다. 글이 길어지거나 화면이 달라지면 물건이 따라 맞춰진다.
import { OVERLAP, PUSH_MS, TRADE, pushAt, reelAt, tradeAt } from './trade';
import beamUrl from '../../assets/side/beam.webp';
import buttonUrl from '../../assets/side/button.webp';
import nutUrl from '../../assets/side/bolt-nut.webp';
import screwsUrl from '../../assets/side/screws.webp';
import crossesUrl from '../../assets/side/crosses.webp';
import pebbleUrl from '../../assets/side/pebble.webp';
import rulesUrl from '../../assets/contents/paper-1.webp';
import rustUrl from '../../assets/side/rust.webp';
import tapeUrl from '../../assets/contents/paper-2.webp';
import treadUrl from '../../assets/side/tread.webp';
import crateUrl from '../../assets/side/crate.webp';
import bezelUrl from '../../assets/side/bezel.webp';
import switchUrl from '../../assets/side/switch.webp';
import challengeUrl from '../../assets/side/word-challenge.webp';
import firstUrl from '../../assets/side/word-first.webp';
import secondUrl from '../../assets/side/word-second.webp';
import { ui } from '../../content/ko/ui';
import { h } from '../dom';
import { loadImage, readGray } from '../grayImage';
import type { RelicId } from '../../run/relics';
import { loadRelicPhotos } from '../relicPhotos';
import { itemMark } from '../shopArt';
import { paintDrum } from './drum';
import { dotGrid } from './grid';
import { CALM } from '../machine/shade';
import { CRATE_LIP, INK, KEY_DEPTH, PAPER, SHADE, SINK, STEEL, createPainter, keyHole, type Box, type Look, type Mark, type Materials, type Painter, labelSize } from './paint';

/** 테이프가 한 줄 밀려 올라오는 시간(ms)과, 이보다 많이 달라지면 움직이지 않고 바로 바꾸는 줄 수 */
const FEED_MS = 170, FEED_ROWS = 3;
/** 테이프를 통째로 갈 때 한 장면의 길이(ms)와, 거리(px)에 따른 시간. 긴 테이프도 너무 오래 걸리지 않게 막는다 */
const REEL_TICK = 33, reelTime = (distance: number) => Math.min(430, 170 + distance * .55);
/** 수순 위의 쇠판에 뚫린 구멍에 든 단추 */
const HEAD_KEYS = 'button';
/** 틈에 늘 걸려 있는 종이 끝(점)과, 첫 줄 위로 남기는 종이(점) */
const LIP = 7, HEAD = 11;
/** 새 테이프가 앞 테이프 위로 나오며 제자리를 지나치는 길이(점) */
const PAST = 4;
/** 유물 칸의 쇠 상자의 가로세로 비율(사진 그대로)과, 산 것이 굴러 들어오거나 쓴 것이 굴러 나가는 시간(ms) */
const CASE_RATIO = 362 / 272, ROLL_MS = 420;
/** 짧게 눌러도 단추가 들어가는 것이 보이게 하는 시간(ms) */
const PRESS_MS = 90;

export interface SideParts {
  title: HTMLElement; rules: HTMLElement; menu: HTMLElement;
  /** 왼쪽 아래의 유물 칸들. 런에만 있다. 이때 Menu는 제목 쇠판에 있다 */
  slots?: { el: HTMLElement; keys: HTMLElement[] };
  head: HTMLElement; tape: HTMLElement; list: HTMLElement; nav: HTMLElement; footer: HTMLElement;
}
export interface Sides {
  el: HTMLElement;
  /** 수순을 통째로 바꾼다. 지금 테이프가 틈으로 말려 들어간 다음, change가 적은 새 테이프가 밀려 나온다 */
  swap(change: () => void): void;
  /** 수순 위의 단추가 구멍 속으로 들어가고, change로 바뀐 단추가 같은 구멍에서 올라온다 */
  exchange(change: () => void): void;
  dispose(): void;
}

let stock: Promise<Materials> | null = null;
/** 양옆과 같은 쇠와 종이의 재료. 유물 사진도 함께 읽어 둔다 */
export const materials = () => (stock ??= loadRelicPhotos().then(() => Promise.all([treadUrl, rustUrl, buttonUrl, beamUrl, pebbleUrl, nutUrl, screwsUrl, crossesUrl, rulesUrl, tapeUrl, switchUrl, bezelUrl, crateUrl].map(async (url) => readGray(await loadImage(url)))))
  .then(([tread, rust, button, beam, pebble, nut, screws, crosses, rules, tape, tact, bezel, crate]) => ({ tread, rust, button, beam, pebble, nut, screws, crosses, rules, tape, tact, bezel, crate })));

/** 그림으로 얹는 글씨. 도전은 직접 써서 찍었고(art-source/side/words.py), 선공과 후공은 명조체 先, 後다(hanja.py). 없는 말은 갈무리로 적는다 */
const WORDS: Record<string, string> = { [ui.submit]: challengeUrl, [ui.black]: firstUrl, [ui.white]: secondUrl };
const written = new Map<string, HTMLImageElement>();
let writing: Promise<unknown> | null = null;
export const loadWords = () => (writing ??= Promise.all(Object.entries(WORDS).map(async ([word, url]) => { written.set(word, await loadImage(url)); })));
/** 이름표에 얹을 글씨. 높이가 size점이다 */
export function mark(word: string, size: number): Mark {
  const image = written.get(word), canvas = h('canvas', {}), context = canvas.getContext('2d', { willReadFrequently: true })!, font = '700 24px Galmuri11';
  context.font = font;
  const width = image ? Math.round(image.naturalWidth / image.naturalHeight * size) : Math.ceil(context.measureText(word).width);
  canvas.width = width; canvas.height = size;
  if (image) { context.imageSmoothingQuality = 'high'; context.drawImage(image, 0, 0, width, size); }
  else { context.font = font; context.textBaseline = 'middle'; context.fillText(word, 0, size / 2); }
  const { data } = context.getImageData(0, 0, width, size);
  return { width, height: size, ink: Float32Array.from({ length: width * size }, (_, i) => data[i * 4 + 3] / 255) };
}

/** 쇠와 종이의 톤마다의 색. [쇠의 바탕 점, 쇠의 밝은 점, 종이] */
const steels = new Map<string, Uint32Array[]>();
/** 찍은 점을 캔버스에 옮긴다. part를 주면 그 네모만 */
export function show(target: HTMLCanvasElement, { dots, tones, width, height }: { dots: Uint8Array; tones?: Uint8Array; width: number; height: number }, part: Box = { x0: 0, y0: 0, x1: width, y1: height }) {
  const theme = getComputedStyle(document.documentElement), rgb = (name: string) => { const v = parseInt(theme.getPropertyValue(name).trim().slice(1), 16); return (255 << 24 | (v & 255) << 16 | (v & 0xff00) | v >> 16) >>> 0; };
  const colors = [0, rgb('--machine-dark'), rgb('--machine-near'), rgb('--machine-sheet'), rgb('--machine-light'), rgb('--light'), 0], context = target.getContext('2d')!;
  if (target.width !== width || target.height !== height) { target.width = width; target.height = height; }
  const w = part.x1 - part.x0, image = context.createImageData(w, part.y1 - part.y0), out = new Uint32Array(image.data.buffer);
  // 쇠는 점과 바탕 사이를 원래 톤으로 메우고, 그림자는 그만큼 비치게 한다
  const mixed = (share: number, face = STEEL) => [0, 8, 16].reduce((c, bit) => c | Math.round((colors[INK] >> bit & 255) * (1 - share) + (colors[face] >> bit & 255) * share) << bit, 255 << 24) >>> 0;
  const key = `${colors[INK]} ${colors[STEEL]} ${colors[PAPER]}`, steel = steels.get(key)
    ?? [...[0, 1 - CALM].map((dot) => Uint32Array.from({ length: 256 }, (_, t) => mixed(dot + CALM * t / 255))), Uint32Array.from({ length: 256 }, (_, t) => mixed(t / 255, PAPER))];
  steels.set(key, steel);
  for (let i = 0; i < out.length; i++) {
    const at = (part.y0 + Math.floor(i / w)) * width + part.x0 + i % w, kind = dots[at], tone = tones?.[at] ?? 0;
    out[i] = kind === SHADE ? (tone << 24 | colors[INK] & 0xffffff) >>> 0 : tone && (kind === INK || kind === STEEL || kind === PAPER) ? steel[kind - INK][tone] : colors[kind];
  }
  context.putImageData(image, part.x0, part.y0);
}

export function createSides(parts: SideParts): Sides {
  const canvas = h('canvas', { class: 'sides', 'aria-hidden': 'true' }), strip = h('canvas', { class: 'tape-paper', 'aria-hidden': 'true' });
  parts.tape.prepend(strip);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let m: Materials | null = null, request = 0, disposed = false, drawn = '', drawnTape = '';
  let pressed = false, hot = false, rows = 0;
  /** 다 그려 둔 그림과 도전 단추의 자리. 누르거나 가리킬 때는 단추만 다시 그린다 */
  let panel: Painter | null = null, plateBox: Box | null = null, words: Mark | undefined, buttonState = '';
  /** 쇠 단추(Menu, 수순 위의 버튼, 화살표)와, 단추를 놓기 전의 그림. 눌리면 단추만 다시 그린다 */
  let bare: { dots: Uint8Array; tones: Uint8Array } | null = null, keyState = '', keyBoxes: Box[] = [], held = '', heldUntil = 0, letGo = 0;
  const headKeys = () => [...parts.head.querySelectorAll<HTMLButtonElement>(HEAD_KEYS)];
  const lookOf = (n: HTMLButtonElement): Look => n.disabled ? 'off' : nameOf(n) === held ? 'press' : n.matches(':hover, :focus-visible') ? 'hot' : 'on';
  const keyNodes = () => [parts.menu, ...headKeys(), ...parts.nav.children].filter((n) => n.getClientRects().length) as HTMLButtonElement[];
  /** 누르는 동안 버튼 요소가 새로 만들어지기도 하므로 자리로 기억한다 */
  const nameOf = (n: Element) => (n === parts.menu ? 'menu' : parts.slots?.el.contains(n) ? `slot${parts.slots.keys.indexOf(n as HTMLElement)}` : `${parts.head.contains(n) ? 'head' : 'nav'}${[...(parts.head.contains(n) ? parts.head.querySelectorAll('button') : parts.nav.children)].indexOf(n as HTMLElement)}`);
  /** 단추와 그 그림자가 닿는 자리와, 그 자리를 단추를 놓기 전의 그림으로 되돌리는 일 */
  const around = (p: Painter, b: Box): Box => ({ x0: Math.max(0, b.x0 - KEY_DEPTH - 3), y0: Math.max(0, b.y0 - 2), x1: Math.min(p.width, b.x1 + 2), y1: Math.min(p.height, b.y1 + KEY_DEPTH + 3) });
  function clear(p: Painter, areas: Box[]) {
    for (const a of areas) for (let y = a.y0; y < a.y1; y++) { const from = y * p.width + a.x0, to = y * p.width + a.x1; p.dots.set(bare!.dots.subarray(from, to), from); p.tones.set(bare!.tones.subarray(from, to), from); }
  }
  function paintKeys(p: Painter, nodes: HTMLButtonElement[], boxes: Box[]): Box[] {
    const looks = nodes.map(lookOf);
    // 단추의 수·폭이 바뀌어도 쇠판 전체를 다시 만들지 않고, 앞뒤 단추가 차지한 자리만 갱신한다.
    const now = JSON.stringify([looks, boxes]);
    if (now === keyState) return [];
    keyState = now;
    const areas = [...keyBoxes, ...boxes].map((b) => around(p, b));
    keyBoxes = boxes;
    clear(p, areas);
    boxes.forEach((b, i) => { p.key(b, looks[i], 20 + i * 4, parts.head.contains(nodes[i])); nodes[i].classList.toggle('sunk', looks[i] === 'press' || looks[i] === 'off'); });
    return areas;
  }

  type Item = { id: RelicId | null; count: string };
  /** 유물 칸마다 지금 보이는 것과, 구르기 전에 있던 것. at은 구르기 시작한 때다 */
  const items: { now: Item; was: Item; at: number }[] = [], calm = matchMedia('(prefers-reduced-motion: reduce)');
  let slotState = '';
  /** 유물 칸: 상자에 뚫은 창 안의 드럼. 든 것이 바뀌면 상점의 드럼처럼 위에서 굴러 내려온다. 바뀐 자리를 돌려준다 */
  function paintSlots(p: Painter, box: (n: Element) => Box): Box[] {
    const keys = (parts.slots?.keys ?? []) as HTMLButtonElement[], time = performance.now();
    if (!keys.length || !keys[0].getClientRects().length) return [];
    keys.forEach((n, i) => {
      const now: Item = { id: (n.dataset.relic || null) as RelicId | null, count: n.dataset.count ?? '' }, item = items[i];
      if (!item) { items[i] = { now, was: now, at: 0 }; return; }
      if (item.now.id !== now.id) { item.was = item.now; item.at = calm.matches ? 0 : time; }
      item.now = now;
    });
    const rolling = items.map(({ at }) => at > 0 && time - at < ROLL_MS), looks = keys.map(lookOf), state = JSON.stringify([looks, items.map((n) => n.now), rolling]);
    if (state === slotState && !rolling.includes(true)) return [];
    slotState = state;
    const areas = keys.map((n) => { const b = box(n); return { x0: b.x0 - 2, y0: b.y0 - 2, x1: b.x1 + 2, y1: b.y1 + 2 }; });
    clear(p, areas);
    keys.forEach((n, i) => {
      const b = box(n), w = b.x1 - b.x0, high = b.y1 - b.y0, { now, was, at } = items[i], t = rolling[i] ? (time - at) / ROLL_MS : 1;
      const next = itemMark(now.id, now.count, w, high), last = rolling[i] ? itemMark(was.id, was.count, w, high) : next;
      paintDrum(p, b, (1 - t) ** 2.4, (k) => (k === 0 ? next : last), true, true);
      // 창의 위와 오른쪽 안쪽에는 상자의 두께가 그늘을 드리운다
      for (let x = b.x0; x < b.x1; x++) for (let k = 0; k < 3; k++) p.set(x, b.y0 + k, INK);
      for (let y = b.y0 + 3; y < b.y1; y++) for (let k = 0; k < 2; k++) p.shade(b.x1 - 1 - k, y, .3 + k * .3);
      if (looks[i] !== 'hot' && looks[i] !== 'press') return;
      for (let x = b.x0 - 2; x < b.x1 + 2; x++) for (const y of [b.y0 - 2, b.y1 + 1]) p.set(x, y, PAPER, .8);
      for (let y = b.y0 - 2; y < b.y1 + 2; y++) for (const x of [b.x0 - 2, b.x1 + 1]) p.set(x, y, PAPER, .8);
    });
    if (rolling.includes(true)) repaint();
    return areas;
  }

  function paint() {
    request = 0;
    if (disposed || !m || !parts.title.getClientRects().length) return;
    const { device, dot, width, height, left, top, screen, box } = dotGrid();
    canvas.parentElement!.style.setProperty('--dot', `${dot}px`);
    const grow = (b: Box, l: number, t: number, r: number, d: number): Box => ({ x0: b.x0 - l, y0: b.y0 - t, x1: b.x1 + r, y1: b.y1 + d });

    const title = box(parts.title), plate: Box = { x0: Math.max(1, title.x0 - 15), y0: 9, x1: title.x1 + 16, y1: height - 9 };
    // 유물 상자는 왼쪽 철판의 아래를 모서리까지 채운다. 칸은 상자의 크기를 따른다
    const chest: Box = { ...plate, y0: plate.y1 - Math.round((plate.x1 - plate.x0) / CASE_RATIO) };
    if (parts.slots) {
      const el = parts.slots.el, wide = chest.x1 - chest.x0, set = (name: string, value: number) => el.style.setProperty(name, `${value}`);
      set('--cell', Math.round(wide * .2125)); set('--gap-x', Math.round(wide * .056)); set('--gap-y', Math.round(wide * .069)); set('--high', chest.y1 - chest.y0);
      const r = el.getBoundingClientRect(), style = getComputedStyle(el), now = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
      const down = Math.round(top / dot + chest.y1 - r.bottom / dot + now('--down')), side = Math.round((chest.x0 + chest.x1) / 2 + left / dot - (r.left + r.right) / 2 / dot + now('--side'));
      set('--down', down); set('--side', side);
    }
    const rules = box(parts.rules), menu = box(parts.menu), head = box(parts.head), tape = box(parts.tape), footer = box(parts.footer), below = parts.slots ? chest : menu;
    // 양쪽 위의 쇠판. 낮은 화면에서는 위가 판 끝에 걸려 짧아지므로, 안에 든 글과 단추를 실제 쇠판의 가운데로 옮긴다
    const EDGE_TOP = 13, plateOf = (b: Box) => ({ y0: Math.max(EDGE_TOP, b.y0 - 10), y1: b.y1 + 2 }), titlePlate = plateOf(title), headPlate = plateOf(head);
    for (const [node, { y0, y1 }] of [[parts.title, titlePlate], [parts.head, headPlate]] as const) {
      const r = node.getBoundingClientRect(), middle = top + (y0 + y1) / 2 * dot;
      node.style.setProperty('--shift', `${Math.round((middle - (r.top + r.bottom) / 2) * device / dot) / (device / dot)}px`);
    }
    const nodes = keyNodes(), keys = nodes.map(box), slots = [...parts.head.querySelectorAll<HTMLElement>('.controls > *')].filter((n) => n.getClientRects().length).map((n) => keyHole(box(n))), text = document.createRange();
    text.selectNodeContents(parts.title.querySelector('h1') ?? parts.title);
    const titleEnd = Math.max(...[...text.getClientRects()].map((r) => (r.right - left) / dot));
    const key = JSON.stringify([width, height, device, title, rules, menu, below, head, tape, footer, parts.footer.textContent, slots, titleEnd]);
    if (key !== drawn) {
      drawn = key;
      const p = createPainter(width, height, 0, 0, screen, m);
      // ---------- 왼쪽 ----------
      const name = { x0: plate.x0 + 4, y0: titlePlate.y0, x1: plate.x1 - 4, y1: titlePlate.y1 };
      p.drop(plate); p.tread(plate, 1);
      p.paper({ x0: name.x0 + 1, y0: name.y1 - 8, x1: name.x1, y1: Math.max(rules.y1 + 4, Math.min(rules.y1 + 15, below.y0 - 5)) }, rules);
      p.rust(name, 1, { face: .28 });
      if (parts.slots) {
        const under = Math.round((chest.x1 - chest.x0) * CRATE_LIP) + 12; // 위 볼트는 턱 아래의 판에 박는다
        p.crate(chest);
        for (const [x, y, n] of [[chest.x0 + 11, chest.y0 + under, 0], [chest.x1 - 11, chest.y0 + under, 1], [chest.x1 - 11, chest.y1 - 11, 0], [chest.x0 + 11, chest.y1 - 11, 1]]) p.screw(x, y, n);
        for (const v of parts.slots.keys.map(box)) p.hole({ x0: v.x0 - 3, y0: v.y0 - 3, x1: v.x1 + 3, y1: v.y1 + 3 });
      }
      p.screw(name.x0 + 16, name.y1 + 12, 1, true); p.screw(name.x1 - 16, name.y1 + 12, 0, true);
      if (titleEnd < name.x1 - 35) p.bolt(name.x1 - 17, Math.min((name.y0 + name.y1) / 2, name.y0 + 18));
      // ---------- 오른쪽 ----------
      const housing: Box = { x0: head.x0 - 12, y0: 9, x1: Math.min(width - 1, head.x1 + 15), y1: height - 9 }, inner = { x0: housing.x0 + 5, x1: housing.x1 - 5 };
      p.drop(housing); p.tread(housing, 4);
      const { y0: top_, y1: bottom } = headPlate;
      p.rust({ ...inner, y0: top_, y1: bottom }, 9, { face: .26 });
      // 긴 구멍에는 두 단추 사이에도 쇠 칸막이가 없다. 왼쪽 단추의 기존 가림은 plunge가 그대로 그린다.
      if (slots[1]) p.hole(slots[1]);
      const window_ = { ...inner, y0: tape.y0 - 2, y1: tape.y1 + 10 };
      p.hole(window_); p.pebble({ x0: inner.x0 + 3, y0: window_.y0 + 1, x1: inner.x1 - 1, y1: window_.y1 - 2 });
      p.beam({ x0: housing.x0 + 2, y0: tape.y1, x1: housing.x1 - 2, y1: tape.y1 + 14 });
      plateBox = footer.y1 > footer.y0 ? { x0: inner.x0 + 2, y0: footer.y0, x1: inner.x1 - 2, y1: footer.y1 } : null;
      if (plateBox) { // 쇠판은 버튼 칸보다 조금 치우쳐 있으므로, 눌리는 자리를 그려진 단추의 가운데로 옮긴다
        const r = parts.footer.getBoundingClientRect(), middle = left + Math.round((plateBox.x0 + plateBox.x1) / 2) * dot;
        parts.footer.style.setProperty('--aside', `${middle - (r.left + r.right) / 2}px`);
      }
      const saying = parts.footer.textContent?.trim();
      words = plateBox && saying ? mark(saying, labelSize(plateBox.y1 - plateBox.y0)) : undefined;
      if (plateBox) p.button(plateBox, pressed ? 1 : 0, hot, words);
      bare = { dots: p.dots.slice(), tones: p.tones.slice() }; keyState = slotState = ''; keyBoxes = [];
      paintKeys(p, nodes, keys); paintSlots(p, box);
      panel = p; buttonState = `${pressed} ${hot}`;
      show(canvas, p);
      Object.assign(canvas.style, { width: `${width * dot}px`, height: `${height * dot}px`, left: `${left}px`, top: `${top}px` });
    }

    if (panel) for (const area of paintKeys(panel, nodes, keys)) show(canvas, panel, area);
    if (panel) for (const area of paintSlots(panel, box)) show(canvas, panel, area);
    if (panel) paintTrade(panel);
    if (panel && plateBox && buttonState !== `${pressed} ${hot}`) {
      buttonState = `${pressed} ${hot}`;
      panel.button(plateBox, pressed ? 1 : 0, hot, words); show(canvas, panel, plateBox);
    }

    // ---------- 테이프 ----------
    const inner = { x0: head.x0 - 3, x1: Math.min(width - 6, head.x1 + 6) };
    const { size, start } = lineBox();
    const from = size ? (parts.tape.getBoundingClientRect().top + start - top) / dot - HEAD : tape.y1 - LIP;
    const tapeKey = JSON.stringify([key.length, width, height, device, tape, Math.round(from)]);
    if (tapeKey !== drawnTape) {
      drawnTape = tapeKey;
      // 아래로 넉넉히 길게 그려, 밀려 올라오거나 말려 들어가는 동안에도 틈까지 이어진다
      const p = createPainter(inner.x1 - inner.x0 + 12, tape.y1 - tape.y0 + 80, inner.x0 - 6, tape.y0, screen, m);
      p.tape({ ...inner, y0: tape.y0 - 8, y1: tape.y1 + 80 }, Math.round(from));
      show(strip, p);
      if (performance.now() < busy && from < tape.y0) tear(strip);
      const r = parts.tape.getBoundingClientRect();
      Object.assign(strip.style, { width: `${p.width * dot}px`, height: `${p.height * dot}px`, left: `${left + (inner.x0 - 6) * dot - r.left}px`, top: `${top + tape.y0 * dot - r.top}px` });
    }
  }
  /** 적힌 줄 전체의 높이와, 테이프 칸의 위 끝에서 첫 줄까지(CSS 픽셀). 밀려 나오는 움직임은 빼고 잰다 */
  function lineBox() {
    const first = parts.list.firstElementChild as HTMLElement | null, last = parts.list.lastElementChild as HTMLElement | null;
    return first && last ? { size: last.offsetTop + last.offsetHeight - first.offsetTop, start: parts.list.offsetTop + first.offsetTop - parts.list.scrollTop } : { size: 0, start: 0 };
  }
  const repaint = () => { if (!request && !disposed) request = requestAnimationFrame(paint); };

  /** 줄이 늘거나 줄면 테이프가 그만큼 밀려 나오거나 말려 들어간다 */
  function feed() {
    const list = parts.list, { size } = lineBox(), moved = size - rows, row = 38;
    rows = size;
    repaint();
    if (performance.now() < busy) return; // 테이프를 가는 중에는 그 움직임이 끝난 자리에 새 줄이 있다
    if (!moved || Math.abs(moved) > row * FEED_ROWS || reduce.matches) return;
    for (const node of [strip, list]) node.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: FEED_MS, easing: 'steps(6, end)' });
  }

  // ---------- 테이프 갈기 ----------
  /** 테이프를 가는 움직임이 모두 끝나는 때와, 새 테이프가 나오기 시작하는 때 */
  let busy = 0, clearAt = 0;
  /** 위 끝이 보이지 않을 만큼 긴 테이프는 자른 자리가 반듯하지 않게 뜯는다 */
  function tear(paper: HTMLCanvasElement) {
    const context = paper.getContext('2d')!;
    for (let x = 0; x < paper.width; x += 2) context.clearRect(x, 0, 2, 1 + (x * 7919 >> 3) % 4);
  }
  /** 테이프가 틈까지 말려 들어가려면 내려가야 하는 거리와 끝도 남기지 않고 다 들어가는 거리(CSS 픽셀), 위 끝이 칸 밖에 있는지 */
  function reach(dot: number) {
    const { size, start } = lineBox(), high = parts.tape.clientHeight, head = size ? start - HEAD * dot : high - LIP * dot;
    return head < 0 ? { distance: high + 10 * dot, whole: high + 10 * dot, over: true } : { distance: Math.max(0, high - LIP * dot - head), whole: high + 2 * dot - head, over: false };
  }
  /** at(ms)만큼 내려가 있는 장면들. 점 단위로 끊어 종이의 점이 어긋나지 않는다 */
  function reel(nodes: Element[], at: (ms: number) => number, dot: number, options: KeyframeAnimationOptions & { duration: number }) {
    const n = Math.max(2, Math.round(options.duration / REEL_TICK));
    const frames = Array.from({ length: n + 1 }, (_, i) => ({ transform: `translateY(${Math.round(at(options.duration * i / n) / dot) * dot}px)`, easing: 'steps(1, end)' }));
    return nodes.map((node) => node.animate(frames, options))[0];
  }
  function swap(change: () => void) {
    if (!m || reduce.matches || !parts.tape.getClientRects().length || getComputedStyle(parts.tape).visibility === 'hidden') { change(); return; }
    if (request) { cancelAnimationFrame(request); paint(); }
    const { dot } = dotGrid(), now = performance.now(), written = lineBox().size > 0, old = reach(dot), { list } = parts;
    // 새 테이프가 나오던 중에 또 바꾸면 나온 만큼만 도로 들어간다
    const out = Math.max(0, new DOMMatrix(getComputedStyle(strip).transform).m42);
    const paper = h('canvas', { class: 'tape-paper', width: strip.width, height: strip.height }), text = list.cloneNode(true) as HTMLElement;
    paper.getContext('2d')!.drawImage(strip, 0, 0);
    paper.style.cssText = strip.style.cssText;
    if (old.over) tear(paper);
    const ghost = h('div', { class: 'tape-gone', 'aria-hidden': 'true', inert: true }, paper, text), scrolled = list.scrollTop;
    for (const node of [strip, list]) for (const a of node.getAnimations()) a.cancel();
    change();
    lines.takeRecords();
    rows = lineBox().size;
    // 양쪽 다 적힌 것이 있으면 다른 종이로 보이게 겹쳐 간다. 한쪽이 비었으면 앞 테이프가 틈까지 들어간 다음 새 테이프가 나온다
    const both = written && rows > 0, next = reach(dot), way = (both ? old.whole : old.distance) - out;
    let wait = Math.max(0, clearAt - now);
    if (way > dot) {
      const duration = reelTime(way);
      if (both) strip.before(ghost); else parts.tape.append(ghost); // 겹쳐 갈 때만 새 테이프의 뒤에 둔다
      text.scrollTop = scrolled;
      reel([paper, text], (ms) => out + way * reelAt(ms / duration), dot, { duration, fill: 'forwards' }).onfinish = () => ghost.remove();
      wait = Math.max(wait, both ? duration * OVERLAP : duration);
    }
    const distance = both ? next.whole : next.distance, past = Math.min(PAST * dot, distance * .1), duration = both ? PUSH_MS : distance > dot ? reelTime(distance) : 0;
    clearAt = now + wait; busy = clearAt + duration;
    if (duration) {
      const coming = reel([strip, list], both ? (ms) => pushAt(ms, distance, past) : (ms) => distance * (1 - reelAt(ms / duration)), dot, { duration, delay: wait, fill: 'backwards' });
      if (next.over) coming.onfinish = () => { busy = 0; drawnTape = ''; repaint(); };
    }
    drawnTape = '';
    repaint();
  }

  // ---------- 단추 갈기 ----------
  /** 갈리는 중인 단추. ghost는 들어가는 글자들이다. 앞뒤 단추의 수와 폭은 달라도 구멍 둘은 같다 */
  let trade: { at: number; ghost: HTMLElement; old: { box: Box; hole: Box; look: Look; seed: number }[] } | null = null;
  const restOf = (look: Look) => look === 'off' || look === 'press' ? SINK : 0;
  function paintTrade(p: Painter) {
    if (!trade) return;
    const { dot, box } = dotGrid(), { old } = trade, now = performance.now() - trade.at - TRADE.wait, fresh = headKeys(), gone = [...trade.ghost.querySelectorAll<HTMLElement>(HEAD_KEYS)];
    if (now >= TRADE.down + TRADE.rest + TRADE.up + TRADE.settle) { endTrade(); repaint(); return; }
    const first = keyNodes().indexOf(fresh[0]), next = fresh.map((n, i) => ({ box: box(n), hole: keyHole(box(n.closest('.key-slot') ?? n)), look: lookOf(n), seed: 20 + (first + i) * 4 }));
    const sinking = now < TRADE.down + TRADE.rest / 2;
    for (const [nodes, keys, on] of [[gone, old, sinking], [fresh, next, !sinking]] as const) nodes.forEach((node, i) => {
      if (!(node.firstElementChild instanceof HTMLElement)) return;
      const sits = restOf(keys[i].look), off = Math.round(tradeAt(now, TRADE.down, TRADE.rest, sits, sits)), slide = (off - sits) * dot;
      node.firstElementChild.style.opacity = on ? String(Math.max(0, 1 - Math.max(0, off - sits) / (KEY_DEPTH + 3))) : '0';
      node.firstElementChild.style.transform = `translate(${-slide}px, ${slide}px)`;
    });
    const keys = (sinking ? old : next).map((k) => { const sits = restOf(k.look); return { ...k, off: Math.round(tradeAt(now, TRADE.down, TRADE.rest, sits, sits)) }; });
    const areas = [...old, ...next].map((k) => around(p, k.box));
    clear(p, areas);
    const holes = keys.reduce<{ box: Box; deep: boolean }[]>((all, k) => {
      const found = all.find((h) => h.box.x0 === k.hole.x0 && h.box.y0 === k.hole.y0 && h.box.x1 === k.hole.x1 && h.box.y1 === k.hole.y1);
      if (found) found.deep &&= k.off > KEY_DEPTH; else all.push({ box: k.hole, deep: k.off > KEY_DEPTH });
      return all;
    }, []);
    for (const hole of holes) if (hole.deep) p.hole(hole.box);
    keys.reverse().forEach((k) => p.plunge(k.box, k.look, k.off, k.seed, k.hole)); // 솟은 왼쪽 단추가 옆 구멍의 모서리 위에 온다
    for (const hole of holes) if (hole.deep) p.keyRim(hole.box);
    for (const a of areas) show(canvas, p, a);
    repaint();
  }
  function endTrade() {
    if (!trade) return;
    trade.ghost.remove(); trade = null; keyState = '';
    for (const n of headKeys()) (n.firstElementChild as HTMLElement | null)?.removeAttribute('style');
  }
  function exchange(change: () => void) {
    if (!m || !panel || reduce.matches || !parts.head.getClientRects().length) { change(); return; }
    endTrade();
    if (request) { cancelAnimationFrame(request); paint(); }
    const { box } = dotGrid(), r = parts.head.getBoundingClientRect(), ghost = parts.head.cloneNode(true) as HTMLElement, first = keyNodes().indexOf(headKeys()[0]);
    const old = headKeys().map((n, i) => ({ box: box(n), hole: keyHole(box(n.closest('.key-slot') ?? n)), look: restOf(lookOf(n)) ? 'off' as Look : 'on' as Look, seed: 20 + (first + i) * 4 }));
    ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
    Object.assign(ghost.style, { position: 'fixed', margin: '0', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, pointerEvents: 'none' });
    parts.head.after(ghost);
    change();
    trade = { at: performance.now(), ghost, old };
    if (request) { cancelAnimationFrame(request); request = 0; }
    paint();
  }

  const sizes = new ResizeObserver(repaint), lines = new MutationObserver(feed), others = new MutationObserver(repaint);
  const button = (e: Event) => (e.target instanceof Element ? e.target.closest('button') : null);
  const press = (e: Event) => { if (button(e)) { pressed = true; repaint(); } };
  const release = () => {
    if (pressed) { pressed = false; repaint(); }
    if (held) letGo = window.setTimeout(() => { held = ''; repaint(); }, Math.max(0, heldUntil - performance.now()));
  };
  const hold = (e: Event) => { const b = button(e); if (b && !b.disabled) { clearTimeout(letGo); held = nameOf(b); heldUntil = performance.now() + PRESS_MS; repaint(); } };
  const over = () => { const now = !!parts.footer.querySelector('button:is(:hover, :focus-visible)'); if (now !== hot) { hot = now; repaint(); } };
  for (const node of Object.values(parts)) if (node) sizes.observe(node instanceof HTMLElement ? node : node.el);
  lines.observe(parts.list, { childList: true, subtree: true, characterData: true });
  others.observe(parts.footer, { childList: true, subtree: true, characterData: true });
  parts.list.addEventListener('scroll', repaint, { passive: true });
  parts.list.addEventListener('input', feed); // 메모를 쓰는 동안 칸이 늘어난다
  parts.footer.addEventListener('pointerdown', press);
  for (const type of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) parts.footer.addEventListener(type, over);
  parts.footer.addEventListener('pointermove', over);
  for (const node of [parts.menu, ...(parts.slots ? [parts.slots.el] : []), parts.head, parts.nav]) {
    node.addEventListener('pointerdown', hold);
    for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout', 'click']) node.addEventListener(type, repaint);
    others.observe(node, { subtree: true, attributes: true, childList: true, characterData: true, attributeFilter: ['disabled', 'class', 'data-relic', 'data-count'] });
  }
  window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('resize', repaint);
  void Promise.all([materials(), document.fonts.ready, loadWords()]).then(([ready]) => { m = ready; repaint(); });

  return {
    el: canvas, swap, exchange,
    dispose() {
      endTrade();
      disposed = true; cancelAnimationFrame(request); clearTimeout(letGo); sizes.disconnect(); lines.disconnect(); others.disconnect();
      window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release); window.removeEventListener('resize', repaint);
    },
  };
}
