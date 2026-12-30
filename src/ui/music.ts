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

function loop(ctx: AudioContext, buffer: AudioBuffer, output: AudioNode, when: number, offset = 0) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(output);
  source.start(when, offset);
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
  // 패드 끝의 파형이 0에서 멀어 반복할 때 튄다. 마지막 5ms만 0으로 연결한다.
  const n = Math.round(pad.sampleRate * 0.005);
  for (let channel = 0; channel < pad.numberOfChannels; channel++) {
    const data = pad.getChannelData(channel);
    for (let i = 0; i < n; i++) data[data.length - 1 - i] *= i / n;
  }

  const music = bus(ctx, ctx.destination, droneOnly ? 0 : 1);
  const title = bus(ctx, music, 1);
  const game = bus(ctx, music, 0);
  const start = ctx.currentTime + 0.05;
  const downbeat = start + INTRO;
  // 드론의 마지막 4박으로 시작해 멜로디 첫 박에서 네 루프의 처음이 일치한다.
  loop(ctx, drone, ctx.destination, start, drone.duration - INTRO);
  loop(ctx, melody1, title, downbeat);
  loop(ctx, melody2, game, downbeat);
  loop(ctx, pad, game, downbeat);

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
