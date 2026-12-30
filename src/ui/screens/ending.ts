// 엔딩: 진짜로 잠에서 깬다. 게임 오버와 똑같이 천장에서 눈을 뜨지만 고를 것이 나오지 않고, 일어나 창으로 가서 블라인드를 올린다.
// 꿈은 초록, 거짓으로 깬 방은 회색, 여기서만 모든 색이 나온다. 장면은 이어지지 않고 뚝뚝 끊어진다.
import type { Screen } from '../../app';
import { go } from '../../app';
import { ui } from '../../content/ko/ui';
import ceilingUrl from '../../assets/ceiling.webp';
import riseUrl from '../../assets/ending/rise.webp';
import windowUrl from '../../assets/ending/window.webp';
import nearUrl from '../../assets/ending/near.webp';
import blindUrl from '../../assets/ending/blind.webp';
import stopUrl from '../../assets/ending/stop.webp';
import reachUrl from '../../assets/ending/reach.webp';
import pullUrl from '../../assets/ending/pull.webp';
import lightUrl from '../../assets/ending/light.webp';
import liftUrl from '../../assets/ending/lift.webp';
import glareUrl from '../../assets/ending/glare.webp';
import grayUrl from '../../assets/ending/morning-gray.webp';
import colorUrl from '../../assets/ending/morning.webp';
import maskUrl from '../../assets/ending/morning-mask.png';
import { ditherPhoto } from '../ditherPhoto';
import { h } from '../dom';
import { ditherGlare, ditherMorning, ditherStill } from '../endingDither';
import { blackOut, clearEyelids, openInRoom } from '../eyelids';
import { music } from '../music';
import { placePhoto } from '../roomPhoto';

type Rgb = readonly [number, number, number];
const ROOM_LIGHT: Rgb = [0x8a, 0x8a, 0x8a], ROOM_DARK: Rgb = [0x0c, 0x0c, 0x0c];
/** 천장 그림에서 옆이 잘려도 전등이 남게 하는 자리(level.ts와 같음) */
const LAMP_X = 0.64;
/** 마지막 장면을 보여 준 뒤 나가는 버튼이 떠오르기까지(ms) */
const LAST_LOOK = 4500;

/** hold: 머무는 시간(ms). light: 두 색 점무늬의 밝은 색. 블라인드가 올라가며 밝아진다. */
type Scene = { hold: number } & (
  | { kind: 'ceiling' }
  | { kind: 'still'; url: string; light: number }
  | { kind: 'glare' }
  | { kind: 'morning'; color: number; glare: number });
const still = (url: string, hold: number, light = 0x8a): Scene => ({ kind: 'still', url, hold, light });
const SCENES: readonly Scene[] = [
  { kind: 'ceiling', hold: 2200 },
  still(riseUrl, 900), still(windowUrl, 750), still(nearUrl, 750), still(blindUrl, 750),
  still(stopUrl, 1300), still(reachUrl, 1000), still(pullUrl, 500),
  still(lightUrl, 350, 0xa8), still(liftUrl, 350, 0xc4), still(glareUrl, 350, 0xdc),
  { kind: 'glare', hold: 700 },
  { kind: 'morning', hold: 350, color: .12, glare: .82 },
  { kind: 'morning', hold: 350, color: .24, glare: .68 },
  { kind: 'morning', hold: 350, color: .36, glare: .55 },
  { kind: 'morning', hold: 0, color: .48, glare: .42 },
];

async function load(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export function endingScreen(): Screen {
  let disposed = false, loaded = false, index = 0, request = 0;
  const timers: number[] = [];
  const later = (run: () => void, ms: number) => { timers.push(window.setTimeout(() => { if (!disposed) run(); }, ms)); };
  const images = new Map<string, HTMLImageElement>();

  const canvas = h('canvas', { class: 'room-photo', width: 1, height: 1, 'aria-hidden': 'true' });
  const home = h('button', { class: 'btn', type: 'button', disabled: true }, ui.home);
  const el = h('div', { class: 'wake ending', role: 'dialog', 'aria-label': ui.ending }, canvas, h('div', { class: 'ending-menu' }, home));

  const size = () => {
    const dpr = window.devicePixelRatio || 1;
    return { dpr, width: Math.max(1, Math.round(window.innerWidth * dpr)), height: Math.max(1, Math.round(window.innerHeight * dpr)) };
  };
  /** 그림 하나를 화면에 꽉 차게 놓고 픽셀을 읽는다 */
  function pixels(url: string, width: number, height: number, focusX = 0.5, smooth = true): ImageData {
    const image = images.get(url)!;
    const context = h('canvas', { width, height }).getContext('2d', { willReadFrequently: true })!;
    const at = placePhoto(width, height, image.naturalWidth, image.naturalHeight, focusX);
    context.imageSmoothingEnabled = smooth;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, at.left, at.top, image.naturalWidth * at.scale, image.naturalHeight * at.scale);
    return context.getImageData(0, 0, width, height);
  }
  function paint(scene: Scene, width: number, height: number): ImageData {
    if (scene.kind === 'ceiling') {
      const image = pixels(ceilingUrl, width, height, LAMP_X);
      ditherPhoto(image.data, width, ROOM_LIGHT, ROOM_DARK);
      return image;
    }
    if (scene.kind === 'still') {
      const image = pixels(scene.url, width, height);
      ditherStill(image.data, width, scene.light);
      return image;
    }
    const gray = pixels(grayUrl, width, height), mask = pixels(maskUrl, width, height, 0.5, false);
    if (scene.kind === 'glare') ditherGlare(gray.data, mask.data, width);
    else ditherMorning(gray.data, pixels(colorUrl, width, height).data, mask.data, width, scene.color, scene.glare);
    return gray;
  }

  /** 다음 장면은 지금 장면이 떠 있는 동안 미리 찍어, 넘어가는 순간 멈칫하지 않게 한다 */
  let ready: { index: number; width: number; image: ImageData } | null = null;
  function prepare(i: number) {
    const { width, height } = size();
    ready = { index: i, width, image: paint(SCENES[i], width, height) };
  }
  function show(i: number) {
    const { dpr, width, height } = size();
    if (ready?.index !== i || ready.width !== width || ready.image.height !== height) prepare(i);
    index = i;
    canvas.width = width; canvas.height = height;
    canvas.style.width = `${width / dpr}px`; canvas.style.height = `${height / dpr}px`;
    canvas.getContext('2d')!.putImageData(ready!.image, 0, 0);
    el.dataset.scene = String(i);
  }
  function play(i: number) {
    show(i);
    if (i === SCENES.length - 1) { ready = null; later(offerHome, LAST_LOOK); return; }
    later(() => prepare(i + 1), 30);
    later(() => play(i + 1), SCENES[i].hold);
  }
  function offerHome() {
    el.classList.add('shown');
    home.disabled = false;
    home.focus({ preventScroll: true });
  }
  home.addEventListener('click', () => {
    home.disabled = true;
    // 메인으로 넘어가면 dispose가 어둠을 걷는다
    blackOut(() => { if (!disposed) go(''); });
  });
  const redraw = () => { if (!request && loaded) request = requestAnimationFrame(() => { request = 0; if (!disposed) show(index); }); };
  window.addEventListener('resize', redraw);

  return {
    el,
    start() {
      music.setDroneOnly(true);
      const urls = [ceilingUrl, grayUrl, colorUrl, maskUrl, ...SCENES.flatMap((s) => s.kind === 'still' ? [s.url] : [])];
      void Promise.all(urls.map(async (url) => { images.set(url, await load(url)); })).then(() => {
        if (disposed) return;
        loaded = true;
        show(0);
        openInRoom(() => { if (!disposed) play(0); });
      }).catch(() => { if (!disposed) { clearEyelids(); offerHome(); } }); // 그림을 못 불러와도 갇히지 않게 한다
    },
    dispose() {
      disposed = true;
      timers.forEach(clearTimeout);
      cancelAnimationFrame(request);
      window.removeEventListener('resize', redraw);
      clearEyelids();
      music.setDroneOnly(false);
    },
  };
}
