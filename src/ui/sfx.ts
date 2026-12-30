// 효과음. place: 돌을 놓거나 판 위의 무언가를 옮길 때(내 수·라플라스의 수 모두). 어느 계열에서 낼지는 level.ts가 정한다.
// click: 버튼을 누를 때(installButtonClicks). 수를 두는 버튼·수순 이동 화살표(그쪽은 place가 맡음), 연구/연습 탭, 메인 체스판, 수순표의 수, 목차의 레벨, 수순 우클릭 메뉴, 주석 저장·취소는 제외.
// result: 도전(증명) 대국의 결과 카드가 뜰 때(승리·패배·포기 같은 소리). 잠에서 깨는 패배도 같음. 연습 대국에서는 안 냄.
import placeUrl from '../assets/sfx/place.mp3';
import clickUrl from '../assets/sfx/btn_dry.wav';
import resultUrl from '../assets/sfx/result.mp3';
import { audioContext, loadBuffer, wakeAudio } from './audio';
import { buttonReleaseDelay, splitButtonSound, type ButtonPhase } from './buttonSound';

const SOUNDS = { place: placeUrl, click: clickUrl, result: resultUrl } as const;
type Sound = keyof typeof SOUNDS;

let buttonBuffers: Record<ButtonPhase, AudioBuffer> | null = null;
let preparingButton: Promise<void> | null = null;
function preloadButton(ctx: AudioContext) {
  return preparingButton ??= loadBuffer(ctx, clickUrl).then((buf) => {
    if (buf) buttonBuffers = splitButtonSound(ctx, buf);
  });
}

/** 준비되지 않은 첫 입력을 나중에 뒤늦게 재생하지 않는다. */
function playButton(phase: ButtonPhase, delayMs = 0) {
  const ctx = audioContext();
  if (!ctx) return;
  wakeAudio(ctx);
  if (!buttonBuffers) { void preloadButton(ctx); return; }
  const source = ctx.createBufferSource();
  source.buffer = buttonBuffers[phase];
  source.connect(ctx.destination);
  source.onended = () => source.disconnect();
  source.start(ctx.currentTime + delayMs / 1000);
}

/** 클릭 소리를 내지 않는 버튼: 수를 두는 판 칸·줍기 버튼, 수순 이동 화살표(국면이 바뀌면 착수 소리),
 *  연구/연습 대국 탭, 메인 체스판의 킹 이동 칸(메뉴 포함), 수순표의 수(국면이 바뀌면 착수 소리), 목차의 레벨,
 *  수순 우클릭 메뉴, 주석 입력칸의 저장·취소 */
const NO_CLICK = '.cell, .take, .arrow-btn, [role="tab"], .king-destination, .chip, .level-row, .toc-row, .tree-menu button, .mnote-edit button';

export const sfx = {
  /** 레벨 화면에 들어올 때 미리 디코딩해 첫 수부터 늦지 않게 한다. */
  preload() {
    const ctx = audioContext();
    if (ctx) for (const url of Object.values(SOUNDS)) void loadBuffer(ctx, url);
  },
  play(name: Sound) {
    if (name === 'click') { playButton('down'); playButton('up', 90); return; }
    const ctx = audioContext();
    if (!ctx) return;
    wakeAudio(ctx);
    void loadBuffer(ctx, SOUNDS[name]).then((buf) => {
      if (!buf) return;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.connect(ctx.destination);
      s.start();
    });
  },
  /** 앱 전체의 버튼 클릭 소리. 한 번만 부른다. 화면을 다시 그려도 놓치지 않게 문서에서 캡처로 받는다. */
  installButtonClicks() {
    const button = (e: Event) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      return b && !b.disabled && !b.matches(NO_CLICK) ? b : null;
    };
    const pointers = new Map<number, HTMLButtonElement>();
    const release = (id: number) => {
      const b = pointers.get(id);
      if (!b) return;
      pointers.delete(id);
      playButton('up', buttonReleaseDelay(b));
    };
    document.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      const b = button(e);
      if (!b) return;
      pointers.set(e.pointerId, b);
      playButton('down');
    }, true);
    window.addEventListener('pointerup', (e) => release(e.pointerId), true);
    window.addEventListener('pointercancel', (e) => release(e.pointerId), true);
    window.addEventListener('blur', () => { for (const id of pointers.keys()) release(id); });
    document.addEventListener('click', (e) => {
      // 포인터는 down/up에서 이미 냈다. 키보드·보조기기·코드의 클릭만 한 쌍으로 낸다.
      if (e.detail === 0 && button(e)) sfx.play('click');
    }, true);
    // 첫 클릭부터 늦지 않게 미리 디코딩
    const ctx = audioContext();
    if (ctx) void preloadButton(ctx);
  },
};
