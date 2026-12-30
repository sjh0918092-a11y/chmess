import { flipReverb } from './flipReverb';

export type PopupPhase = 'open' | 'close';
// 팝업 소리를 10ms 당긴다. 원본 파일은 두고 재생 시작점만 옮긴다.
export const POPUP_ADVANCE = .01;

/** 양 끝의 기울기가 0인 코사인 페이드. */
export function cosineFade(t: number): number {
  return (1 + Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;
}
const FADE = Float32Array.from({ length: 257 }, (_, i) => cosineFade(i / 256));
// 공간 버스의 리버브 22%에 80%를 보내, 열림·닫힘에 같은 약 18% 전송량을 쓴다.
const POPUP_ROOM_SEND = .8;
const strikes = new WeakMap<AudioBuffer, AudioBuffer>();

export interface PopupOpening {
  strike(): void;
  cancel(): void;
}

/** 첫 타격은 진입 때, 두 번째 타격은 판이 실제로 되돌아가는 프레임에서 재생한다. */
export function playPopupOpening(ctx: BaseAudioContext, original: AudioBuffer): PopupOpening {
  const output = ctx.createGain(), first = ctx.createBufferSource(), firstGain = ctx.createGain();
  output.connect(ctx.destination);
  const room = sendPopupReverb(ctx, output), now = ctx.currentTime;
  // 두 타격의 파형과 피치는 그대로 두고, 타격 사이의 대기만 실제 동작에 맡긴다.
  const firstOffset = .30, secondOffset = .676, firstEnd = now + secondOffset - firstOffset;
  let struck = false, cancelled = false, firstAlive = true;
  const cleanup = () => { output.disconnect(); room.disconnect(); };
  first.buffer = original; first.connect(firstGain).connect(output);
  firstGain.gain.setValueAtTime(0, now);
  firstGain.gain.linearRampToValueAtTime(1, now + .002);
  firstGain.gain.setValueAtTime(1, firstEnd - .012);
  firstGain.gain.linearRampToValueAtTime(0, firstEnd);
  first.onended = () => { firstAlive = false; first.disconnect(); firstGain.disconnect(); if (cancelled) cleanup(); };
  first.start(now, firstOffset); first.stop(firstEnd);
  function stopFirst() {
    if (!firstAlive) return;
    const t = ctx.currentTime, end = Math.min(firstEnd, t + .012);
    const level = Math.min(1, Math.max(0, (t - now) / .002), Math.max(0, (firstEnd - t) / .012));
    firstGain.gain.cancelScheduledValues(t);
    firstGain.gain.setValueAtTime(level, t);
    firstGain.gain.linearRampToValueAtTime(0, Math.max(t, end));
    first.stop(Math.max(t, end));
  }
  return {
    strike() {
      if (struck || cancelled) return;
      struck = true; stopFirst();
      const t = ctx.currentTime, source = ctx.createBufferSource(), attack = ctx.createGain();
      source.buffer = original; source.connect(attack).connect(output);
      attack.gain.setValueAtTime(0, t); attack.gain.linearRampToValueAtTime(1, t + .002);
      output.gain.setValueCurveAtTime(FADE, t + .74 - secondOffset, 1.4 - .74);
      source.onended = () => { source.disconnect(); attack.disconnect(); cleanup(); };
      source.start(t, secondOffset); source.stop(t + 1.4 - secondOffset);
    },
    cancel() {
      if (struck || cancelled) return;
      cancelled = true;
      if (firstAlive) stopFirst(); else cleanup();
    },
  };
}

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
export function playPopupSound(ctx: BaseAudioContext, original: AudioBuffer, phase: PopupPhase) {
  const source = ctx.createBufferSource(), output = ctx.createGain();
  const now = ctx.currentTime, closing = phase === 'close';
  source.buffer = closing ? secondStrike(ctx, original) : original;
  const end = Math.min(closing ? .9 : 1.4, source.buffer.duration) - POPUP_ADVANCE, fadeFrom = (closing ? .10 : .74) - POPUP_ADVANCE;
  output.gain.setValueAtTime(1, now);
  output.gain.setValueCurveAtTime(FADE, now + fadeFrom, end - fadeFrom);
  source.connect(output).connect(ctx.destination);
  const roomSend = closing ? null : sendPopupReverb(ctx, output);
  // 직접음이 끝나도 공유 공간 버스는 남아 있어 추가 잔향이 자연스럽게 이어진다.
  source.onended = () => { source.disconnect(); output.disconnect(); roomSend?.disconnect(); };
  source.start(now, POPUP_ADVANCE);
  source.stop(now + end);
}
