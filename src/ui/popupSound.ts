export type PopupPhase = 'open' | 'close';

/** 양 끝의 기울기가 0인 코사인 페이드. */
export function cosineFade(t: number): number {
  return (1 + Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;
}
const FADE = Float32Array.from({ length: 257 }, (_, i) => cosineFade(i / 256));
const ATTACK = Float32Array.from({ length: 33 }, (_, i) => 1 - cosineFade(i / 32));
// 앞의 거의 들리지 않는 대기 구간을 첫 큰 타격 직전까지 건너뛴다.
const OPEN_LEAD = .352;
const strikes = new WeakMap<AudioBuffer, AudioBuffer>();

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

/** 열기: 앞 대기 구간을 빼고, 원음의 잔향 페이드 위치는 유지한다. */
export function playPopupSound(ctx: BaseAudioContext, original: AudioBuffer, phase: PopupPhase) {
  const source = ctx.createBufferSource(), output = ctx.createGain();
  const now = ctx.currentTime, closing = phase === 'close';
  source.buffer = closing ? secondStrike(ctx, original) : original;
  const offset = closing ? 0 : OPEN_LEAD;
  const end = Math.min(closing ? .9 : 1.4 - offset, source.buffer.duration - offset), fadeFrom = closing ? .10 : .74 - offset;
  if (closing) output.gain.setValueAtTime(1, now);
  else output.gain.setValueCurveAtTime(ATTACK, now, .002); // 잘라 낸 경계에서 클릭 잡음이 나지 않게 2ms만 부드럽게 올린다.
  output.gain.setValueCurveAtTime(FADE, now + fadeFrom, end - fadeFrom);
  source.connect(output).connect(ctx.destination);
  source.onended = () => { source.disconnect(); output.disconnect(); };
  source.start(now, offset);
  source.stop(now + end);
}
