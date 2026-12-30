import { audioContext, loadBuffer, wakeAudio } from './audio';
import droneUrl from '../assets/music/background drone.wav';
import titleUrl from '../assets/music/main melody 1.wav';
import gameUrl from '../assets/music/main melody 2.wav';
import padUrl from '../assets/music/synth pad.wav';

const INTRO = 4 * 60 / 100;
const CROSSFADE = 1.5;
let inGame = false;
let droneOnly = false;
let started = false;

function bus(ctx: AudioContext, output: AudioNode, volume: number) {
  const node = ctx.createGain();
  node.gain.value = volume;
  node.connect(output);
  return node;
}

function loop(ctx: AudioContext, buffer: AudioBuffer, output: AudioNode, when: number) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(output);
  source.start(when);
}

function fade(param: AudioParam, target: number, at: number, seconds: number) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at);
  else {
    const current = param.value;
    param.cancelScheduledValues(at);
    param.setValueAtTime(current, at);
  }
  if (seconds) param.linearRampToValueAtTime(target, at + seconds);
  else param.setValueAtTime(target, at);
}

async function boot(ctx: AudioContext) {
  const [drone, melody1, melody2, pad] = await Promise.all(
    [droneUrl, titleUrl, gameUrl, padUrl].map(url => loadBuffer(ctx, url)),
  );
  if (!drone || !melody1 || !melody2 || !pad) {
    console.warn('배경 음악을 불러오지 못했습니다.');
    return;
  }
  // 잔향을 보존하면서 반복 경계의 샘플 값 차이만 마지막 3ms에 걸쳐 보정한다.
  for (const buffer of [drone, pad]) {
    const n = Math.round(buffer.sampleRate * 0.003);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      const last = data.length - 1;
      const delta = data[0] - data[last];
      for (let i = 0; i < n; i++) {
        data[last - i] += delta * (1 + Math.cos(Math.PI * i / n)) / 2;
      }
    }
  }

  const music = bus(ctx, ctx.destination, droneOnly ? 0 : 1);
  const title = bus(ctx, music, 1);
  const game = bus(ctx, music, 0);
  const start = ctx.currentTime + 0.05;
  const downbeat = start + INTRO;
  // 멜로디 파일에 첫 4박의 쉼이 이미 들어 있다. 네 트랙을 같은 위치에서 시작한다.
  loop(ctx, drone, ctx.destination, start);
  loop(ctx, melody1, title, start);
  loop(ctx, melody2, game, start);
  loop(ctx, pad, game, start);

  engine = { ctx, downbeat, title, game, music };
  if (inGame) crossfade();
}

let engine: { ctx: AudioContext; downbeat: number; title: GainNode; game: GainNode; music: GainNode } | undefined;

function crossfade() {
  if (!engine) return;
  const { ctx, downbeat, title, game } = engine;
  // 첫 박 전에 게임에 들어가도 멜로디 1은 원래 음량으로 시작한다.
  const at = Math.max(ctx.currentTime, downbeat);
  fade(title.gain, inGame ? 0 : 1, at, CROSSFADE);
  fade(game.gain, inGame ? 1 : 0, at, CROSSFADE);
}

function switchMode(next: boolean) {
  if (inGame === next) return;
  inGame = next;
  crossfade();
}

export const music = {
  start() {
    if (started) return;
    const ctx = audioContext();
    if (!ctx) return;
    started = true;
    wakeAudio(ctx);
    void boot(ctx);
  },
  toTitle() { switchMode(false); },
  toGame() { switchMode(true); },
  setDroneOnly(next: boolean, fadeOut = 0) {
    if (droneOnly === next) return;
    droneOnly = next;
    if (engine) fade(engine.music.gain, next ? 0 : 1, engine.ctx.currentTime, next ? fadeOut : CROSSFADE);
  },
};
