import { audioContext, audioOutput, loadBuffer, wakeAudio } from './audio';
import droneUrl from '../assets/music/background drone.wav';
import titleUrl from '../assets/music/main melody 1.wav';
import gameUrl from '../assets/music/main melody 2.wav';
import padUrl from '../assets/music/synth pad.wav';

const BEAT = 60 / 100;
const LOOP_SECONDS = 32 * BEAT;
const PHRASE = 12 * BEAT;
const MELODY_SECONDS = 3 * PHRASE;
const PAD_SECONDS = 2 * PHRASE;
const PAD_LOOP_START = LOOP_SECONDS - PAD_SECONDS;
// 두 멜로디 파일은 첫 음의 어택 앞 약 5ms가 잘려 있다. 온전한 셋째 구절에서 가져와 잇는다.
// 44.1kHz와 48kHz에서 모두 정수 샘플이라 재생할 때 보간되지 않는다.
const ATTACK_LEAD = 0.01;
const ATTACK_BLEND = 0.005;
// 셋째 구절의 첫 음이 첫 구절과 같은 파형이 되는 어긋남(44.1kHz 샘플 수로 잰 값).
const TITLE_ATTACK_SHIFT = 5 / 44100;
const GAME_ATTACK_SHIFT = -23 / 44100;
const CROSSFADE = 1.5;
// 메인은 패드 없이 멜로디만 나와 게임보다 훨씬 작으므로 6dB 더 키운다.
const TITLE_MELODY_GAIN = 10 ** (9 / 20);
const GAME_MELODY_GAIN = 10 ** (3 / 20);
const DRONE_GAIN = 10 ** (-2 / 20);
let inGame = false;
let droneOnly = false;
let started = false;

function bus(ctx: AudioContext, output: AudioNode, volume: number) {
  const node = ctx.createGain();
  node.gain.value = volume;
  node.connect(output);
  return node;
}

function loop(ctx: AudioContext, buffer: AudioBuffer, output: AudioNode, when: number, duration = LOOP_SECONDS, loopStart = 0, lead = 0) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  // 리샘플링으로 마지막에 한 프레임이 더 붙어도 지정한 길이를 정확히 반복한다.
  source.loopStart = loopStart;
  source.loopEnd = loopStart + duration;
  source.connect(output);
  // lead가 있으면 루프 끝에 둔 그만큼을 먼저 내고 when에 루프 처음으로 들어간다.
  if (lead) source.start(when - lead, source.loopEnd - lead);
  else source.start(when);
}

/** 등전력 곡선(sin·cos)을 짧은 직선 여러 개로 따라가며 지금 음량에서 target까지 바꾼다.
 *  setValueCurveAtTime은 진행 중인 곡선과 겹치면 오류가 나서 쓰지 않는다. */
function fade(ctx: AudioContext, param: AudioParam, target: number, seconds: number, at = ctx.currentTime) {
  const now = ctx.currentTime;
  const from = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(from, now);
  if (at > now) param.setValueAtTime(from, at);
  else at = now;
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const v = target > from
      ? from + (target - from) * Math.sin(t * Math.PI / 2)
      : target + (from - target) * Math.cos(t * Math.PI / 2);
    param.linearRampToValueAtTime(v, at + t * seconds);
  }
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

// 첫 음을 패드와 맞추고 남은 4박은 루프 끝에 둔다. 구절 간격은 12박으로 유지한다.
// 잘린 어택은 루프 맨 끝에 두고, 첫 음의 처음 몇 ms에서 원래 파형으로 넘긴다.
function melodyLoop(ctx: AudioContext, buffer: AudioBuffer, attackShift: number) {
  const length = Math.round(MELODY_SECONDS * buffer.sampleRate);
  const lead = Math.round(ATTACK_LEAD * buffer.sampleRate);
  const blend = Math.round(ATTACK_BLEND * buffer.sampleRate);
  const donor = Math.round((2 * PHRASE + attackShift) * buffer.sampleRate);
  const result = ctx.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const source = buffer.getChannelData(ch);
    result.copyToChannel(source, ch);
    result.copyToChannel(source.subarray(donor - lead, donor), ch, length - lead);
    const data = result.getChannelData(ch);
    for (let i = 0; i < blend; i++) {
      const original = Math.sin(Math.PI / 2 * i / blend) ** 2;
      data[i] = original * data[i] + (1 - original) * source[donor + i];
    }
  }
  return result;
}

// 처음에는 원본의 도입부부터 재생한다. 이후 4.8~19.2초를 반복해 두 화음의
// 전환 시점을 보존하고, 마지막 2박만 같은 화음의 반복 시작 직전 구간과 겹친다.
function preparePad(pad: AudioBuffer) {
  const end = Math.round(LOOP_SECONDS * pad.sampleRate);
  const start = Math.round(PAD_LOOP_START * pad.sampleRate);
  const overlap = Math.round(2 * BEAT * pad.sampleRate);
  for (let ch = 0; ch < pad.numberOfChannels; ch++) {
    const data = pad.getChannelData(ch);
    for (let i = 0; i < overlap; i++) {
      const angle = Math.PI / 2 * i / (overlap - 1);
      const j = end - overlap + i;
      data[j] = data[j] * Math.cos(angle) + data[start - overlap + i] * Math.sin(angle);
    }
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
  const titleMelody = melodyLoop(ctx, melody1, TITLE_ATTACK_SHIFT);
  const gameMelody = melodyLoop(ctx, melody2, GAME_ATTACK_SHIFT);
  preparePad(pad);
  bridge(drone, 9.6, 0.5, 0.5);

  const music = bus(ctx, audioOutput(ctx, 'music'), droneOnly ? 0 : 1);
  // 게임 화면에서 바로 시작하면 멜로디 2와 패드를 첫 샘플부터 함께 낸다.
  const title = bus(ctx, music, inGame ? 0 : 1);
  const game = bus(ctx, music, inGame ? 1 : 0);
  const droneEQ = ctx.createBiquadFilter();
  droneEQ.type = 'lowshelf';
  droneEQ.frequency.value = 120;
  droneEQ.gain.value = -3;
  droneEQ.connect(bus(ctx, audioOutput(ctx, 'music'), DRONE_GAIN));
  const start = ctx.currentTime + 0.05;
  // 드론은 32박, 패드는 24박, 두 멜로디는 36박 주기로 같은 시각에 시작한다.
  loop(ctx, drone, droneEQ, start);
  loop(ctx, titleMelody, bus(ctx, title, TITLE_MELODY_GAIN), start, MELODY_SECONDS, 0, ATTACK_LEAD);
  loop(ctx, gameMelody, bus(ctx, game, GAME_MELODY_GAIN), start, MELODY_SECONDS, 0, ATTACK_LEAD);
  loop(ctx, pad, game, start, PAD_SECONDS, PAD_LOOP_START);

  engine = { ctx, title, game, music };
}

let engine: { ctx: AudioContext; title: GainNode; game: GainNode; music: GainNode } | undefined;

function crossfade() {
  if (!engine) return;
  const { ctx, title, game } = engine;
  fade(ctx, title.gain, inGame ? 0 : 1, CROSSFADE);
  fade(ctx, game.gain, inGame ? 1 : 0, CROSSFADE);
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
    if (engine) fade(engine.ctx, engine.music.gain, next ? 0 : 1, next ? fadeOut : CROSSFADE);
  },
};
