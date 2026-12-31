import { audioOutput } from '../audio';

// 기계음은 원본 PCM 구간을 그대로 재생하고 효과는 출력할 때만 적용한다.
const levels = [-6.8, -8.1, -7.6, -4.1, -7.9, -15.2];

function impulse(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate;
  const ir = ctx.createBuffer(2, Math.round(2.25 * rate), rate);
  let seed = 4637;
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let low = 0;
    let power = 0;
    for (let i = Math.round(.028 * rate); i < data.length; i++) {
      const t = i / rate - .028;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      low += .25 * (seed / 2147483648 - 1 - low);
      data[i] = low * Math.min(1, t / .04) * Math.exp(-3.5 * t);
      power += data[i] ** 2;
    }
    const scale = 1 / Math.sqrt(power);
    for (let i = 0; i < data.length; i++) data[i] *= scale;
  }
  return ir;
}

export function machineRoom(ctx: BaseAudioContext, effects = true) {
  const filter = (type: BiquadFilterType, hz: number, q: number, db = 0) => {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    node.gain.value = db;
    return node;
  };
  const input = filter('highpass', 78, 0);
  const dry = input.connect(filter('peaking', 2600, .85, -6))
    .connect(filter('lowpass', 3900, -3)).connect(filter('lowpass', 3900, -3));
  const output = ctx.createGain();
  const reverb = ctx.createConvolver();
  reverb.normalize = false;
  reverb.buffer = impulse(ctx);
  const wet = ctx.createGain();
  wet.gain.value = .22;
  dry.connect(output);
  dry.connect(reverb).connect(wet).connect(output);
  output.connect(audioOutput(ctx, 'effects'));

  return {
    play(buffer: AudioBuffer, index: number, at = ctx.currentTime) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const level = ctx.createGain();
      const amplitude = 10 ** (levels[index] / 20);
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(amplitude, at + .01);
      level.gain.setValueAtTime(amplitude, at + buffer.duration - .1);
      level.gain.linearRampToValueAtTime(0, at + buffer.duration);
      source.connect(level).connect(effects ? input : output);
      source.start(at);
      return source;
    },
    fadeOut() {
      output.gain.setValueAtTime(1, ctx.currentTime);
      output.gain.linearRampToValueAtTime(0, ctx.currentTime + .12);
      window.setTimeout(() => output.disconnect(), 180);
    },
  };
}
