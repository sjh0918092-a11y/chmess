export type PopupPhase = 'open' | 'close';

/** 양 끝의 기울기가 0인 코사인 페이드. */
export function cosineFade(t: number): number {
  return (1 + Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;
}
const FADE = Float32Array.from({ length: 257 }, (_, i) => cosineFade(i / 256));
const CLOSE_TIME = 1.12, REVERB_TIME = .9;
const strikes = new WeakMap<AudioBuffer, AudioBuffer>();
const rooms = new WeakMap<BaseAudioContext, AudioBuffer>();

/** 앞 타격만 남긴다. 뒤의 무음은 컨볼버 잔향이 끝날 시간을 확보한다. */
function firstStrike(ctx: BaseAudioContext, original: AudioBuffer): AudioBuffer {
  const cached = strikes.get(original);
  if (cached) return cached;
  const rate = original.sampleRate, from = Math.round(.352 * rate), to = Math.round(.55 * rate);
  const hit = to - from, attack = Math.round(.002 * rate), fade = Math.round(.025 * rate);
  const out = ctx.createBuffer(original.numberOfChannels, Math.ceil(CLOSE_TIME * rate), rate);
  for (let channel = 0; channel < original.numberOfChannels; channel++) {
    const source = original.getChannelData(channel), target = out.getChannelData(channel);
    for (let i = 0; i < hit; i++) {
      const head = 1 - cosineFade(i / attack), tail = cosineFade((i - (hit - fade)) / (fade - 1));
      target[i] = source[from + i] * head * tail;
    }
  }
  strikes.set(original, out);
  return out;
}

/** 외부 음원 없이 Web Audio 컨볼버에 쓸 짧은 스테레오 공간 응답을 만든다. */
function room(ctx: BaseAudioContext): AudioBuffer {
  const cached = rooms.get(ctx);
  if (cached) return cached;
  const out = ctx.createBuffer(2, Math.ceil(REVERB_TIME * ctx.sampleRate), ctx.sampleRate);
  let seed = 0x51f15e;
  for (let channel = 0; channel < 2; channel++) {
    const data = out.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const t = i / (data.length - 1);
      data[i] = (seed / 0x80000000 - 1) * Math.exp(-6.9 * t) * cosineFade(t);
    }
  }
  rooms.set(ctx, out);
  return out;
}

/** 열기: 두 타격 뒤부터 일찍 페이드. 닫기: 앞 타격 하나와 컨볼버 잔향. */
export function playPopupSound(ctx: BaseAudioContext, original: AudioBuffer, phase: PopupPhase) {
  const source = ctx.createBufferSource(), output = ctx.createGain(), nodes: AudioNode[] = [source, output];
  const now = ctx.currentTime, closing = phase === 'close', end = closing ? CLOSE_TIME : Math.min(1.4, original.duration);
  const fadeFrom = closing ? .18 : .74;
  source.buffer = closing ? firstStrike(ctx, original) : original;
  output.gain.setValueAtTime(1, now);
  output.gain.setValueCurveAtTime(FADE, now + fadeFrom, end - fadeFrom);
  output.connect(ctx.destination);

  if (closing) {
    const dry = ctx.createGain(), wet = ctx.createGain(), delay = ctx.createDelay(.1), reverb = ctx.createConvolver(), tone = ctx.createBiquadFilter();
    dry.gain.value = .85; wet.gain.value = .35; delay.delayTime.value = .014;
    reverb.buffer = room(ctx);
    tone.type = 'lowpass'; tone.frequency.value = 4200; tone.Q.value = .5;
    source.connect(dry).connect(output);
    source.connect(delay).connect(reverb).connect(tone).connect(wet).connect(output);
    nodes.push(dry, wet, delay, reverb, tone);
  } else source.connect(output);

  // 닫기 버퍼의 무음까지 재생한 뒤 정리하므로, 타격이 끝나도 리버브는 잘리지 않는다.
  source.onended = () => { for (const node of nodes) node.disconnect(); };
  source.start(now);
  source.stop(now + end);
}
