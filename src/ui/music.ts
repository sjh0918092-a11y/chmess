// 배경 음악. 메인 음악(8마디)과 게임 음악(8마디 층 + 14마디 층, 56마디마다 처음으로)을 한 박자 틀 위에서 함께 돌리고,
// 화면을 옮길 때는 소리를 끄고 켜지 않고 두 묶음(bus)의 음량만 엇갈려 바꾼다(크로스페이드).
//
// - 세 루프는 모두 T0에 함께 시작하므로 언제나 같은 마디·같은 박에 있다.
// - 게임 음악의 앞 8마디는 메인과 같은 멜로디다. 메인에 있는 동안 14마디 층은 1~8마디만 되풀이하게 묶어 두고(loopEnd를 8마디에),
//   게임으로 넘어가면 풀어서(loopEnd를 14마디에) 9마디로 이어 가게 한다. 그래서 게임 음악은 늘 그 같은 8마디로 시작한다.
// - 루프 길이는 파일 길이가 아니라 BPM으로 정한다(MP3의 앞뒤 무음·패딩 때문에 파일 길이로는 층끼리 어긋난다).
// - 화면 규칙(app.ts·title.ts): 메인 → 메인 음악. 레벨·프롤로그 → 게임 음악(메인 북쪽은 킹이 움직이기 시작할 때부터).
//   목차·설정은 나오던 음악을 그대로 이어 간다(게임에서 왔으면 게임 음악, 메인에서 왔으면 메인 음악, 바로 열었으면 없음).
// - 추가 층(8마디): 도전(증명) 대국 중에는 challenge, 연습 대국 중에는 bot을 게임 음악 위에 얹는다(level.ts가 setLayer로 알림).
//   둘 다 T0부터 무음으로 함께 돌고 있다가, 대국이 시작되면 다음 박에 맞춰 1마디 동안 키우고, 대국이 끝나면 바로 줄인다.
import mainUrl from '../assets/music/main-8.mp3';
import game8Url from '../assets/music/game-8.mp3';
import game14Url from '../assets/music/game-14.mp3';
import challengeUrl from '../assets/music/challenge-8.mp3';
import botUrl from '../assets/music/bot-8.mp3';
import { audioContext, loadBuffer, wakeAudio } from './audio';

const BPM = 94;
const BEATS_PER_BAR = 4;
const BAR_S = BEATS_PER_BAR * 60 / BPM;
const L8 = 8 * BAR_S;
const L14 = 14 * BAR_S;
const FADE_IN_S = 0.8;
const CROSSFADE_S = 1.5;
/** 브라우저가 MP3 인코더 지연을 빼 주지 않을 때(파일이 BPM 길이보다 길 때) 쓰는 LAME 기본 지연 */
const LAME_DELAY_S = 1105 / 44100;
/** 추가 층: 다음 박에서 시작해 1마디 동안 키움, 끝나면 바로 이만큼 줄임 */
const LAYER_IN_S = BAR_S;
const LAYER_OUT_S = 1.5;
/** 잠에서 깰 때는 뚝 끊고(잡음이 나지 않을 만큼만), 다시 잠들면 천천히 돌아온다 */
const SILENCE_S = 0.02;
const UNSILENCE_S = 1.5;
/** 14마디 층을 풀 때 8마디 끝까지 이만큼도 안 남았으면, 처음으로 돌아간 뒤에 푼다 */
const RELEASE_MARGIN_S = 0.05;

type Mode = 'none' | 'title' | 'game';
export type Layer = 'challenge' | 'bot';

interface Track { buffer: AudioBuffer; start: number }
interface Engine {
  ctx: AudioContext;
  main: Track; game8: Track; game14: Track;
  titleBus: GainNode; gameBus: GainNode;
  /** 두 묶음이 모두 지나는 전체 음량. 잠에서 깬 동안 0 */
  master: GainNode;
  layers: Record<Layer, GainNode>;
  /** 모든 루프의 0마디 시각 */
  t0: number;
  /** 지금 도는 14마디 층과 묶여 있는지 */
  g14: AudioBufferSourceNode; g14Held: boolean;
}

let mode: Mode = 'none';
let engine: Promise<Engine | null> | null = null;
let rehold = 0;
let layer: Layer | null = null;
let silent = false;

async function loadTrack(ctx: AudioContext, url: string, bars: number): Promise<Track> {
  const buffer = await loadBuffer(ctx, url);
  if (!buffer) throw new Error('음악을 불러오지 못했습니다.');
  // Chromium(=Electron)은 LAME 헤더를 읽어 지연을 빼 주므로 길이가 BPM 길이와 같다. 더 길면 지연이 남은 것.
  const start = buffer.duration - bars * BAR_S > 0.005 ? LAME_DELAY_S : 0;
  return { buffer, start };
}

function loopSource(ctx: AudioContext, track: Track, length: number, out: AudioNode): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = track.buffer;
  s.loop = true;
  s.loopStart = track.start;
  s.loopEnd = track.start + length;
  s.connect(out);
  return s;
}

/** T0 틀에 맞춰 8마디 주기의 같은 자리에서 시작한다 */
function startAligned(e: Engine, s: AudioBufferSourceNode, track: Track, when: number) {
  s.start(when, track.start + ((when - e.t0) % L8 + L8) % L8);
}

function boot(): Promise<Engine | null> {
  engine ??= (async () => {
    const ctx = audioContext();
    if (!ctx) return null;
    try {
      const [main, game8, game14, challenge, bot] = await Promise.all([
        loadTrack(ctx, mainUrl, 8), loadTrack(ctx, game8Url, 8), loadTrack(ctx, game14Url, 14),
        loadTrack(ctx, challengeUrl, 8), loadTrack(ctx, botUrl, 8),
      ]);
      const titleBus = ctx.createGain(), gameBus = ctx.createGain();
      titleBus.gain.value = 0;
      gameBus.gain.value = 0;
      const master = ctx.createGain();
      master.gain.value = silent ? 0 : 1;
      master.connect(ctx.destination);
      titleBus.connect(master);
      gameBus.connect(master);
      const t0 = ctx.currentTime + 0.05;
      // 처음부터 게임이면(레벨에서 새로고침 등) 14마디 층을 묶지 않고 1마디부터 그대로 진행한다.
      const held = mode !== 'game';
      const g14 = loopSource(ctx, game14, held ? L8 : L14, gameBus);
      loopSource(ctx, main, L8, titleBus).start(t0, main.start);
      loopSource(ctx, game8, L8, gameBus).start(t0, game8.start);
      g14.start(t0, game14.start);
      const layers = {} as Record<Layer, GainNode>;
      for (const [name, track] of [['challenge', challenge], ['bot', bot]] as const) {
        const g = ctx.createGain();
        g.gain.value = 0;
        g.connect(gameBus);
        loopSource(ctx, track, L8, g).start(t0, track.start);
        layers[name] = g;
      }
      const e: Engine = { ctx, main, game8, game14, titleBus, gameBus, master, layers, t0, g14, g14Held: held };
      master.gain.value = silent ? 0 : 1; // 불러오는 사이에 바뀌었을 수 있다
      applyLayer(e);
      return e;
    } catch {
      return null;
    }
  })();
  return engine;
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

/** T0 틀의 다음 박 시각 */
function nextBeat(e: Engine): number {
  const beat = 60 / BPM;
  return e.t0 + Math.ceil((e.ctx.currentTime - e.t0 + 0.02) / beat) * beat;
}

/** 지금 대국에 맞는 추가 층만 키우고 나머지는 줄인다 */
function applyLayer(e: Engine) {
  for (const name of ['challenge', 'bot'] as const) {
    const g = e.layers[name].gain;
    // 예약만 되고 아직 안 올라간 페이드인도 취소되도록 꺼질 층에도 늘 fade를 건다
    if (name === layer) fade(e.ctx, g, 1, LAYER_IN_S, nextBeat(e));
    else fade(e.ctx, g, 0, LAYER_OUT_S);
  }
}

/** 14마디 층을 풀어 9마디로 이어 가게 한다. 8마디 끝 바로 앞이면 처음으로 돌아간 뒤에 푼다. */
function release(e: Engine) {
  if (!e.g14Held) return;
  const left = L8 - ((e.ctx.currentTime - e.t0) % L8 + L8) % L8;
  if (e.ctx.state === 'running' && left < RELEASE_MARGIN_S) {
    window.setTimeout(() => { if (mode === 'game') release(e); }, (left + RELEASE_MARGIN_S) * 1000);
    return;
  }
  e.g14.loopEnd = e.game14.start + L14;
  e.g14Held = false;
}

/** 게임 음악이 다 줄어든 뒤 14마디 층을 새로 만들어 다시 1~8마디에 묶는다(다음 게임도 앞 8마디로 시작하도록). */
function hold(e: Engine) {
  if (e.g14Held) return;
  e.g14.stop();
  e.g14 = loopSource(e.ctx, e.game14, L8, e.gameBus);
  startAligned(e, e.g14, e.game14, e.ctx.currentTime + 0.05);
  e.g14Held = true;
}

async function apply(next: Mode) {
  if (mode === next) return;
  const from = mode;
  mode = next;
  const ctx = audioContext();
  if (!ctx) return;
  wakeAudio(ctx);
  const e = await boot();
  if (!e || mode !== next) return;
  const seconds = from === 'none' ? FADE_IN_S : CROSSFADE_S;
  window.clearTimeout(rehold);
  if (next === 'game') release(e);
  fade(ctx, e.titleBus.gain, next === 'title' ? 1 : 0, seconds);
  fade(ctx, e.gameBus.gain, next === 'game' ? 1 : 0, seconds);
  if (next === 'title') rehold = window.setTimeout(() => { if (mode === 'title') hold(e); }, seconds * 1000 + 100);
}

export const music = {
  /** 메인에 들어왔을 때 */
  toTitle() { void apply('title'); },
  /** 레벨·프롤로그로 갈 때(메인 북쪽은 킹이 움직이기 시작할 때) */
  toGame() { void apply('game'); },
  /** 잠에서 깬 동안 음악을 끊는다. 루프는 무음으로 계속 돌아 박자가 어긋나지 않는다. */
  setSilent(next: boolean) {
    if (silent === next) return;
    silent = next;
    if (engine) void engine.then((e) => {
      if (e && silent === next) fade(e.ctx, e.master.gain, next ? 0 : 1, next ? SILENCE_S : UNSILENCE_S);
    });
  },
  /** 대국 추가 층. 도전 대국 중 'challenge', 연습 대국 중 'bot', 대국이 없거나 끝났으면 null */
  setLayer(next: Layer | null) {
    if (layer === next) return;
    layer = next;
    // 아직 음악을 불러오는 중이면 다 불러온 뒤 boot가 적용한다
    if (engine) void engine.then((e) => { if (e) applyLayer(e); });
  },
};
