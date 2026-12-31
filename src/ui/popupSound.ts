import { audioOutput } from './audio';
import { flipReverb } from './flipReverb';

export type PopupPhase = 'open' | 'close';
// 팝업 소리를 10ms 당긴다. 원본 파일은 두고 재생 시작점만 옮긴다.
export const POPUP_ADVANCE = .01;
// 체감 음량이 착수음보다 조금 크고 결과음보다 작게 낮춘다. 리버브로 갈라지기 전에 걸어 잔향도 함께 줄인다.
export const POPUP_GAIN: Record<PopupPhase, number> = { open: 10 ** (-3 / 20), close: 10 ** (-4.5 / 20) };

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
  return sendRoom(ctx, input, POPUP_ROOM_SEND);
}

/** 공유 공간 버스로 amount만큼 보낸다. */
export function sendRoom(ctx: BaseAudioContext, input: AudioNode, amount: number): GainNode {
  const send = ctx.createGain();
  send.gain.value = amount;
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
  const source = ctx.createBufferSource(), output = ctx.createGain(), level = ctx.createGain();
  const now = ctx.currentTime, closing = phase === 'close';
  source.buffer = closing ? secondStrike(ctx, original) : original;
  const end = Math.min(closing ? .9 : 1.4, source.buffer.duration) - POPUP_ADVANCE, fadeFrom = (closing ? .10 : .74) - POPUP_ADVANCE;
  output.gain.setValueAtTime(1, now);
  output.gain.setValueCurveAtTime(FADE, now + fadeFrom, end - fadeFrom);
  level.gain.value = POPUP_GAIN[phase];
  source.connect(output).connect(level).connect(audioOutput(ctx, 'effects'));
  const roomSend = closing ? null : sendPopupReverb(ctx, level);
  // 직접음이 끝나도 공유 공간 버스는 남아 있어 추가 잔향이 자연스럽게 이어진다.
  source.onended = () => { source.disconnect(); output.disconnect(); level.disconnect(); roomSend?.disconnect(); };
  source.start(now, POPUP_ADVANCE);
  source.stop(now + end);
}
