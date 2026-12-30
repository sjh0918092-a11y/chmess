import { audioContext, loadBuffer, wakeAudio } from './audio';
import droneUrl from '../assets/music/background drone.wav';
import titleUrl from '../assets/music/main melody 1.wav';
import gameUrl from '../assets/music/main melody 2.wav';
import padUrl from '../assets/music/synth pad.wav';

const INTRO = 4 * 60 / 100;
const LOOP_SECONDS = 19.2;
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
  // 리샘플링으로 마지막에 한 프레임이 더 붙어도 8마디를 정확히 반복한다.
  source.loopEnd = LOOP_SECONDS;
  source.connect(output);
  source.start(when + offset, offset);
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

// 같은 파일 안에서 끊기지 않은 잔향이나 화음 전환을 가져와 루프 양쪽에 겹친다.
// 경계에서는 두 채널 모두 같은 연속 구간만 쓰고, 원래 길이와 박자는 유지한다.
function bridge(buffer: AudioBuffer, center: number, before: number, after: number) {
  const frame = (seconds: number) => Math.round(seconds * buffer.sampleRate);
  const mid = frame(center);
  const left = frame(before), right = frame(after);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  for (let i = -left; i < right; i++) {
    const j = i < 0 ? frame(LOOP_SECONDS) + i : i;
    const t = 1 - Math.abs(i) / (i < 0 ? left : right);
    const angle = t * t * (3 - 2 * t) * Math.PI / 2;
    const original = Math.cos(angle), overlap = Math.sin(angle);
    for (const data of channels) data[j] = original * data[j] + overlap * data[mid + i];
  }
}

async function boot(ctx: AudioContext) {
  const [drone, melody1, melody2, pad] = await Promise.all(
    [droneUrl, titleUrl, gameUrl, padUrl].map(url => loadBuffer(ctx, url)),
  );
  if (!drone || !melody1 || !melody2 || !pad) {
    console.warn('배경 음악을 불러오지 못했습니다.');
    return;
  }
  // 멜로디 첫 구절의 잔향, 패드의 같은 화음 전환, 드론의 중간 반복 구간.
  bridge(melody1, 4.8, 0.24, 1.6);
  bridge(melody2, 4.8, 0.24, 1.6);
  bridge(pad, 10.2, 0.6, 0.6);
  bridge(drone, 9.6, 0.5, 0.5);

  const music = bus(ctx, ctx.destination, droneOnly ? 0 : 1);
  const title = bus(ctx, music, 1);
  const game = bus(ctx, music, 0);
  const start = ctx.currentTime + 0.05;
  const downbeat = start + INTRO;
  // 첫 재생에서만 앞 루프의 잔향을 건너뛴다. 이후에는 0초부터 온전히 반복한다.
  loop(ctx, drone, ctx.destination, start);
  loop(ctx, melody1, title, start, 1.6);
  loop(ctx, melody2, game, start, 1.6);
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
