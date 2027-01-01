import { audioOutput } from './audio';

/** 판 회전음의 직접음은 그대로 두고, 짧은 스테레오 공간 잔향만 더한다. */
/** 공간 버스가 돌려주는 잔향의 비율 */
export const ROOM_WET = .22;
const rooms = new WeakMap<BaseAudioContext, GainNode>();

export function flipReverb(ctx: BaseAudioContext): GainNode {
  const cached = rooms.get(ctx);
  if (cached) return cached;
  const rate = ctx.sampleRate, duration = 1.6, delay = .022;
  const impulse = ctx.createBuffer(2, Math.round(duration * rate), rate);
  let seed = 9137;
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    let low = 0, power = 0;
    for (let i = Math.round(delay * rate); i < data.length; i++) {
      const t = Math.max(0, i / rate - delay);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      low += .25 * (seed / 2147483648 - 1 - low);
      const fade = Math.min(1, (data.length - 1 - i) / (.25 * rate));
      data[i] = low * Math.min(1, t / .025) * Math.exp(-6 * t) * (1 - Math.cos(Math.PI * fade)) / 2;
      power += data[i] ** 2;
    }
    const scale = 1 / Math.sqrt(power);
    for (let i = 0; i < data.length; i++) data[i] *= scale;
  }

  const input = ctx.createGain(), reverb = ctx.createConvolver(), wet = ctx.createGain();
  reverb.normalize = false;
  reverb.buffer = impulse;
  wet.gain.value = ROOM_WET;
  input.connect(reverb).connect(wet).connect(audioOutput(ctx, 'effects'));
  // 입력 소리가 끝나도 이 버스를 남겨 두어 컨볼버 잔향이 자연스럽게 끝나게 한다.
  rooms.set(ctx, input);
  return input;
}
