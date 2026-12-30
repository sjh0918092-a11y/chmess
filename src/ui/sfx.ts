// 효과음. place: 돌을 놓거나 판 위의 무언가를 옮길 때(내 수·라플라스의 수 모두). 어느 계열에서 낼지는 level.ts가 정한다.
// click: 버튼을 누를 때(installButtonClicks). 수를 두는 버튼·수순 이동 화살표(그쪽은 place가 맡음), 연구/연습 탭, 메인 체스판, 수순표의 수, 목차의 레벨, 수순 우클릭 메뉴, 주석 저장·취소는 제외.
// result: 도전(증명) 대국의 결과 카드가 뜰 때(승리·패배·포기 같은 소리). 잠에서 깨는 패배도 같음. 연습 대국에서는 안 냄.
import placeUrl from '../assets/sfx/place.mp3';
import originalClick from '../assets/sfx/btn.wav';
import resultUrl from '../assets/sfx/result.mp3';
import { audioContext, loadBuffer, wakeAudio } from './audio';

// Vite 빌드 시 새 음원이 있으면 우선 사용한다.
const dry = import.meta.glob<string>('../assets/sfx/btn_dry*.wav', {
  eager: true, query: '?url', import: 'default',
})['../assets/sfx/btn_dry.wav'];
const clickUrl = dry || originalClick;
const SOUNDS = { place: placeUrl, click: clickUrl, result: resultUrl } as const;
type Sound = keyof typeof SOUNDS;

/** 클릭 소리를 내지 않는 버튼: 수를 두는 판 칸·줍기 버튼, 수순 이동 화살표(국면이 바뀌면 착수 소리),
 *  연구/연습 대국 탭, 메인 체스판의 킹 이동 칸(메뉴 포함), 수순표의 수(국면이 바뀌면 착수 소리), 목차의 레벨,
 *  수순 우클릭 메뉴, 주석 입력칸의 저장·취소 */
const NO_CLICK = '.cell, .take, .arrow-btn, [role="tab"], .king-destination, .chip, .level-row, .toc-row, .tree-menu button, .mnote-edit button';

// btn_dry의 두 타격 구간에서 각각 시작점을 찾고 4ms 여유를 둔다.
function attack(buf: AudioBuffer, from: number, to: number) {
  const samples = buf.getChannelData(0);
  const start = Math.floor(from * buf.sampleRate);
  const end = Math.min(samples.length, Math.floor(to * buf.sampleRate));
  let peak = 0;
  for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(samples[i]));
  for (let i = start; i < end; i++) {
    if (Math.abs(samples[i]) > peak * 0.22) return Math.max(from, i / buf.sampleRate - 0.004);
  }
  return from;
}

function installDryClicks() {
  let down = 0, up = 0;
  let buffer: AudioBuffer | null = null;
  const ctx = audioContext();
  if (!ctx) return;
  void loadBuffer(ctx, dry).then(buf => {
    if (!buf) return;
    down = attack(buf, 0, 0.45);
    up = attack(buf, 0.45, 0.85);
    buffer = buf;
  });

  function button(e: Event) {
    const b = e.target instanceof Element ? e.target.closest('button') : null;
    return b && !b.matches(NO_CLICK) && !b.matches(':disabled') ? b : null;
  }

  function playPart(release: boolean) {
    if (!ctx || !buffer) return;
    wakeAudio(ctx);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    source.connect(gain).connect(ctx.destination);
    const now = ctx.currentTime;
    source.start(now, release ? up : down);
    function fade(end: number) {
      if (ctx!.currentTime >= now + up - down) return;
      gain.gain.cancelScheduledValues(ctx!.currentTime);
      gain.gain.setValueAtTime(1, Math.max(ctx!.currentTime, end - 0.012));
      gain.gain.linearRampToValueAtTime(0, end);
      source.stop(end);
    }
    if (!release) fade(now + up - down);
    return () => fade(Math.min(now + up - down, ctx.currentTime + 0.012));
  }

  const held = new Map<number, () => void>();
  function finish(id: number) {
    const stop = held.get(id);
    if (!stop) return;
    held.delete(id);
    stop();
    playPart(true);
  }
  document.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !button(e)) return;
    const stop = playPart(false);
    if (stop) held.set(e.pointerId, stop);
  }, true);
  window.addEventListener('pointerup', e => finish(e.pointerId), true);
  window.addEventListener('pointercancel', e => finish(e.pointerId), true);
  window.addEventListener('blur', () => held.forEach((_, id) => finish(id)));
  document.addEventListener('click', e => {
    if (!button(e)) return;
    if (!buffer) sfx.play('click');
    else if (e.detail === 0) {
      const stop = playPart(false);
      window.setTimeout(() => { stop?.(); playPart(true); }, 90);
    }
  }, true);
}

export const sfx = {
  /** 레벨 화면에 들어올 때 미리 디코딩해 첫 수부터 늦지 않게 한다. */
  preload() {
    const ctx = audioContext();
    if (ctx) for (const url of Object.values(SOUNDS)) void loadBuffer(ctx, url);
  },
  play(name: Sound) {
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
    if (dry) return installDryClicks();
    document.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      if (b && !b.disabled && !b.matches(NO_CLICK)) sfx.play('click');
    }, true);
    // 첫 클릭부터 늦지 않게 미리 디코딩
    const ctx = audioContext();
    if (ctx) void loadBuffer(ctx, SOUNDS.click);
  },
};
