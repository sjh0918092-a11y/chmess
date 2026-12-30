import { flipReverb } from './flipReverb';

export type PopupPhase = 'open' | 'close';
// 닫힘 등 별도의 동기화 기준이 없는 팝업 소리는 기존처럼 10ms 당긴다.
export const POPUP_ADVANCE = .01;
// btn_dry.wav 두 번째 타격의 피크. 파형을 나누거나 속도를 바꾸지 않고 이 지점을 맞춘다.
const SECOND_STRIKE = 30221 / 44100;
export interface PopupSync {
  strikeAt: number;
  active(): boolean;
  onStart(clock: (() => number) | null): void;
}

/** 양 끝의 기울기가 0인 코사인 페이드. */
export function cosineFade(t: number): number {
  return (1 + Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;
}
const FADE = Float32Array.from({ length: 257 }, (_, i) => cosineFade(i / 256));
// 공간 버스의 리버브 22%에 80%를 보내, 열림·닫힘에 같은 약 18% 전송량을 쓴다.
const POPUP_ROOM_SEND = .8;
const strikes = new WeakMap<AudioBuffer, AudioBuffer>();

/** 직접음 경로는 유지하고, 열림·닫힘에 같은 공간 잔향을 보낸다. */
export function sendPopupReverb(ctx: BaseAudioContext, input: AudioNode): GainNode {
  const send = ctx.createGain();
  send.gain.value = POPUP_ROOM_SEND;
  input.connect(send).connect(flipReverb(ctx));
  return send;
}

/** 앞 타격을 빼고 뒤 타격과 원음에 담긴 잔향만 남긴다. */
function secondStrike(ctx: BaseAudioContext, original: AudioBuffer): AudioBuffer {
  const cached = strikes.get(original);
  if (cached) return cached;
  const rate = original.sampleRate, from = Math.round(.676 * rate), attack = Math.round(.002 * rate);
  const out = ctx.createBuffer(original.numberOfChannels, original.length - from, rate);
  for (let channel = 0; channel < original.numberOfChannels; channel++) {
    const source = original.getChannelData(channel), target = out.getChannelData(channel);
    target.set(source.subarray(from));
    for (let i = 0; i < attack; i++) target[i] *= 1 - cosineFade(i / attack);
  }
  strikes.set(original, out);
  return out;
}

/** 열기: 두 타격 뒤부터 일찍 페이드. 닫기: 뒤 타격 하나, 추가 리버브 없이 코사인 페이드. */
export function playPopupSound(ctx: BaseAudioContext, original: AudioBuffer, phase: PopupPhase, strikeAt?: number): () => number {
  const source = ctx.createBufferSource(), output = ctx.createGain();
  const now = ctx.currentTime, closing = phase === 'close';
  source.buffer = closing ? secondStrike(ctx, original) : original;
  const offset = !closing && strikeAt !== undefined ? Math.max(0, SECOND_STRIKE - strikeAt) : POPUP_ADVANCE;
  const end = Math.min(closing ? .9 : 1.4, source.buffer.duration) - offset, fadeFrom = (closing ? .10 : .74) - offset;
  output.gain.setValueAtTime(strikeAt === undefined ? 1 : 0, now);
  if (strikeAt !== undefined) output.gain.linearRampToValueAtTime(1, now + .002);
  output.gain.setValueCurveAtTime(FADE, now + fadeFrom, end - fadeFrom);
  source.connect(output).connect(ctx.destination);
  const roomSend = closing ? null : sendPopupReverb(ctx, output);
  // 직접음이 끝나도 공유 공간 버스는 남아 있어 추가 잔향이 자연스럽게 이어진다.
  source.onended = () => { source.disconnect(); output.disconnect(); roomSend?.disconnect(); };
  source.start(now, offset);
  source.stop(now + end);
  const wallStart = performance.now();
  return () => {
    // 출력 장치의 재생 위치에 화면을 맞춘다. 디코딩·렌더링 시간과 출력 지연을 애니메이션에 더하지 않는다.
    const audio = ctx as AudioContext, stamp = audio.getOutputTimestamp?.();
    if (stamp?.performanceTime !== undefined && stamp.performanceTime > 0 && stamp.contextTime !== undefined) return stamp.contextTime + (performance.now() - stamp.performanceTime) / 1000 - now;
    return ctx.state === 'suspended' ? (performance.now() - wallStart) / 1000 : ctx.currentTime - now;
  };
}
