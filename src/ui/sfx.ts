// 효과음. place: 돌을 놓거나 판 위의 무언가를 옮길 때(내 수·라플라스의 수 모두). 어느 계열에서 낼지는 level.ts가 정한다.
// click: 버튼을 누를 때(installButtonClicks). 수를 두는 버튼·수순 이동 화살표(그쪽은 place가 맡음), 연구/연습 탭, 메인 체스판, 수순표의 수, 목차의 레벨, 수순 우클릭 메뉴, 주석 저장·취소는 제외.
// result: 도전(증명) 대국의 결과 카드가 뜰 때(승리·패배·포기 같은 소리). 잠에서 깨는 패배도 같음. 연습 대국에서는 안 냄.
// popup: 열기는 두 타격 뒤 코사인 페이드, 닫기는 close.wav 전체 재생. 둘 다 같은 공간 리버브를 더한다.
// flip: 연구·연습 대국 사이에서 판이 실제로 회전하기 시작할 때 한 번.
import placeUrl from '../assets/sfx/place.mp3';
import clickUrl from '../assets/sfx/btn_new.wav';
import popupUrl from '../assets/sfx/btn_dry.wav';
import popupCloseUrl from '../assets/sfx/popup-close.wav';
import resultUrl from '../assets/sfx/result.mp3';
import flipUrl from '../assets/sfx/change.wav';
import { audioContext, audioOutput, loadBuffer, wakeAudio } from './audio';
import { playPopupSound, POPUP_ADVANCE, POPUP_GAIN, sendPopupReverb, sendRoom, type PopupPhase } from './popupSound';
import { flipReverb } from './flipReverb';
import { softenPeaks } from './softenPeaks';

const SOUNDS = { place: placeUrl, click: clickUrl, result: resultUrl, popup: popupUrl, flip: flipUrl } as const;
type Sound = keyof typeof SOUNDS;
// 클릭음은 사용자가 녹음한 소리다. 튀는 두 곳(1.3kHz, 5kHz 위)만 가볍게 누르고 저음을 조금 받친다.
// 고음을 더 깎으면 쇳소리가 죽어 뽁뽁이처럼 들린다. 버튼은 자주 누르므로 팝업음보다 작게 둔다. 사용자가 들으며 맞춘 값이다.
const CLICK_GAIN = 10 ** (-6.4 / 20);
// 때리는 순간만 뾰족하게 커서 튄다. 그 순간만 5dB쯤 누른다. 녹음 파일은 그대로 둔다.
const CLICK_CEILING = .33;
const softened = new WeakMap<AudioBuffer, AudioBuffer>();
function softClick(ctx: BaseAudioContext, original: AudioBuffer): AudioBuffer {
  let out = softened.get(original);
  if (!out) {
    out = ctx.createBuffer(original.numberOfChannels, original.length, original.sampleRate);
    const channels = Array.from({ length: original.numberOfChannels }, (_, c) => out!.getChannelData(c));
    channels.forEach((data, c) => data.set(original.getChannelData(c)));
    softenPeaks(channels, original.sampleRate, CLICK_CEILING);
    softened.set(original, out);
  }
  return out;
}
// 연달아 눌러도 복사한 소리처럼 들리지 않게, 누를 때마다 높낮이(비율)와 크기(dB)를 이 안에서 조금씩 바꾼다.
const CLICK_PITCH_SPREAD = .03, CLICK_LEVEL_SPREAD = 1;
const spread = (amount: number) => (Math.random() * 2 - 1) * amount;
function clickTone(ctx: BaseAudioContext, input: AudioNode): AudioNode {
  const filter = (type: BiquadFilterType, hz: number, db: number, q = 1) => {
    const node = ctx.createBiquadFilter();
    node.type = type; node.frequency.value = hz; node.gain.value = db; node.Q.value = q;
    return node;
  };
  return input.connect(filter('peaking', 250, 2, .8)).connect(filter('peaking', 1300, -2.5, 1.2)).connect(filter('highshelf', 5000, -5));
}
// 팝업·회전음과 같은 공간의 잔향을 얇게 섞는다.
const CLICK_ROOM_SEND = .5;
// 녹음 앞의 무음(초)을 건너뛰어 누르자마자 나게 한다.
const CLICK_FROM = .016;
// 리버브를 포함한 체감 음량을 팝업 열림·닫힘과 맞춘다(착수음보다 조금 크고 결과음보다 작음).
const FLIP_GAIN = 10 ** (-11 / 20);
// 회전음의 첫 타격(0.36초)과 마지막 타격(0.98초)만 낮춰 둘을 같은 크기로 맞춘다. 녹음 파일은 그대로 둔다. [초, 배율]
const FLIP_FIRST_STRIKE = 10 ** (-3.2 / 20);
const FLIP_LAST_STRIKE = 10 ** (-9 / 20);
const FLIP_SHAPE = [
  [0, 1], [.335, 1], [.355, FLIP_FIRST_STRIKE], [.425, FLIP_FIRST_STRIKE], [.45, 1],
  [.955, 1], [.975, FLIP_LAST_STRIKE], [1.06, FLIP_LAST_STRIKE], [1.17, 1],
] as const;
let flipVoice: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let flipRequest = 0;

/** 클릭 소리를 내지 않는 버튼: 수를 두는 판 칸·줍기 버튼, 수순 이동 화살표(국면이 바뀌면 착수 소리),
 *  연구/연습 대국 탭, 메인 체스판의 킹 이동 칸(메뉴 포함), 수순표의 수(국면이 바뀌면 착수 소리), 목차의 레벨,
 *  수순 우클릭 메뉴, 주석 입력칸의 저장·취소 */
const NO_CLICK = '.cell, .take, .arrow-btn, [role="tab"], .king-destination, .chip, .level-row, .toc-row, .tree-menu button, .mnote-edit button';

export const sfx = {
  /** 레벨 화면에 들어올 때 미리 디코딩해 첫 수부터 늦지 않게 한다. */
  preload() {
    const ctx = audioContext();
    if (ctx) {
      for (const url of [...Object.values(SOUNDS), popupCloseUrl]) void loadBuffer(ctx, url);
      flipReverb(ctx); // 첫 회전 프레임에서 공간 응답을 만들며 늦어지지 않게 미리 준비한다.
    }
  },
  play(name: Sound, popupPhase: PopupPhase = 'open') {
    const ctx = audioContext();
    if (!ctx) return;
    wakeAudio(ctx);
    const request = name === 'flip' ? ++flipRequest : 0;
    const url = name === 'popup' && popupPhase === 'close' ? popupCloseUrl : SOUNDS[name];
    void loadBuffer(ctx, url).then((buf) => {
      if (!buf || (name === 'flip' && request !== flipRequest)) return;
      if (name === 'popup' && popupPhase === 'open') { playPopupSound(ctx, buf, popupPhase); return; }
      const s = ctx.createBufferSource();
      s.buffer = name === 'click' ? softClick(ctx, buf) : buf;
      if (name === 'click') s.playbackRate.value = 1 + spread(CLICK_PITCH_SPREAD);
      const level = name === 'click' ? CLICK_GAIN * 10 ** (spread(CLICK_LEVEL_SPREAD) / 20) : name === 'flip' ? FLIP_GAIN : name === 'popup' ? POPUP_GAIN.close : null;
      const gain = level === null ? null : ctx.createGain();
      const shape = name === 'flip' ? ctx.createGain() : null;
      if (gain && level !== null) { gain.gain.value = level; (shape ? s.connect(shape) : name === 'click' ? clickTone(ctx, s) : s).connect(gain).connect(audioOutput(ctx, 'effects')); }
      else s.connect(audioOutput(ctx, 'effects'));
      const roomSend = gain && name === 'popup' ? sendPopupReverb(ctx, gain) : gain && name === 'click' ? sendRoom(ctx, gain, CLICK_ROOM_SEND) : null;
      if (name === 'flip' && gain) {
        gain.connect(flipReverb(ctx));
        if (flipVoice) {
          const old = flipVoice, now = ctx.currentTime;
          old.gain.gain.setValueAtTime(old.gain.gain.value, now);
          old.gain.gain.linearRampToValueAtTime(0, now + .02);
          old.source.stop(now + .02);
        }
        flipVoice = { source: s, gain };
      }
      s.onended = () => { s.disconnect(); shape?.disconnect(); gain?.disconnect(); roomSend?.disconnect(); if (flipVoice?.source === s) flipVoice = null; };
      if (name === 'popup') s.start(0, POPUP_ADVANCE);
      else if (name === 'click') s.start(0, CLICK_FROM);
      else {
        const at = ctx.currentTime;
        if (shape) for (const [t, v] of FLIP_SHAPE) { if (t) shape.gain.linearRampToValueAtTime(v, at + t); else shape.gain.setValueAtTime(v, at); }
        s.start(at);
      }
    });
  },
  /** 앱 전체의 버튼 클릭 소리. 한 번만 부른다. 화면을 다시 그려도 놓치지 않게 문서에서 캡처로 받는다. */
  installButtonClicks() {
    const consoleWidth = matchMedia('(min-width: 1000px)');
    document.addEventListener('click', (e) => {
      const b = e.target instanceof Element ? e.target.closest('button') : null;
      if (!b || b.disabled || b.matches(NO_CLICK)) return;
      // 자체 열림 효과음이 있는 콘솔의 여는 버튼은 중복 클릭음을 내지 않는다.
      if (consoleWidth.matches && b.hasAttribute('data-popup-sound')) return;
      sfx.play('click');
    }, true);
    // 첫 클릭부터 늦지 않게 미리 디코딩
    const ctx = audioContext();
    if (ctx) { void loadBuffer(ctx, SOUNDS.click).then((buf) => { if (buf) softClick(ctx, buf); }); flipReverb(ctx); }
  },
};
