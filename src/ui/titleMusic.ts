// 타이틀 음악. 메인에서 살짝 키우며 틀고, 메인에서 이어 간 목차·설정에서는 계속 틀며, 레벨·프롤로그로 가면(메인의 북쪽은 킹이 움직이기 시작할 때부터) 서서히 끈다.
// 게임 안에서 목차·설정으로 가면 틀지 않는다(멈춘 음악은 메인에 와야 다시 튼다).
// 끊김 없이 되풀이하려고 Web Audio로 튼다. MP3 앞머리의 무음은 되풀이 구간에서 뺀다.
import musicUrl from '../assets/music/title.mp3';

const FADE_IN_S = 0.8;
const FADE_OUT_S = 1.5;
/** 이 크기 이하는 무음으로 본다(16비트 기준 약 2). */
const SILENCE = 2 / 32768;

let context: AudioContext | null = null;
let buffer: Promise<AudioBuffer | null> | null = null;
let source: AudioBufferSourceNode | null = null;
let gain: GainNode | null = null;
/** 지금 음악이 나와야 하는가. 디코딩·자동재생 해제를 기다리는 동안 바뀔 수 있다. */
let wanted = false;

function audioContext(): AudioContext | null {
  if (context) return context;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  return context;
}

function load(ctx: AudioContext): Promise<AudioBuffer | null> {
  buffer ??= fetch(musicUrl)
    .then((r) => r.arrayBuffer())
    .then((data) => ctx.decodeAudioData(data))
    .catch(() => null);
  return buffer;
}

/** 앞머리 무음(MP3 인코더 지연)이 끝나는 시각. 되풀이는 여기서부터 한다. */
function soundStart(buf: AudioBuffer): number {
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) if (Math.abs(data[i]) > SILENCE) return i / buf.sampleRate;
  return 0;
}

/** 브라우저가 소리를 막았으면 첫 클릭·키 입력 때 다시 시도한다. Electron은 자동재생을 허용하므로 바로 나온다. */
function unlockOnGesture(ctx: AudioContext) {
  const retry = () => {
    window.removeEventListener('pointerdown', retry, true);
    window.removeEventListener('keydown', retry, true);
    if (wanted) void ctx.resume();
  };
  window.addEventListener('pointerdown', retry, true);
  window.addEventListener('keydown', retry, true);
}

async function start() {
  const ctx = audioContext();
  if (!ctx) return;
  // 막혔으면 resume이 끝나지 않으므로 바로 첫 입력을 기다린다. 풀리면 그 리스너는 아무 일도 안 한다.
  if (ctx.state !== 'running') {
    void ctx.resume();
    unlockOnGesture(ctx);
  }
  const buf = await load(ctx);
  if (!buf || !wanted || source) return;
  gain = ctx.createGain();
  gain.connect(ctx.destination);
  // 살짝 페이드인. 자동재생이 막혀 멈춘 동안에는 시간이 흐르지 않으므로 풀린 뒤에 올라온다.
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_IN_S);
  source = ctx.createBufferSource();
  source.buffer = buf;
  source.loop = true;
  source.loopStart = soundStart(buf);
  source.loopEnd = buf.duration;
  source.connect(gain);
  source.start(0, source.loopStart);
}

export const titleMusic = {
  /** 메인에 들어왔을 때. 이미 나오고 있으면 그대로 두고, 멈췄거나 꺼지는 중이었으면 처음부터 다시 튼다. */
  play() {
    wanted = true;
    if (!source) void start();
  },
  /** 레벨·프롤로그에 들어왔을 때. 서서히 줄이고 멈춘다. 다음에 메인에서 틀면 처음부터. */
  fadeOut() {
    wanted = false;
    if (!source || !gain || !context) return;
    const s = source, g = gain, now = context.currentTime;
    source = null;
    gain = null;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(g.gain.value, now);
    g.gain.linearRampToValueAtTime(0, now + FADE_OUT_S);
    s.stop(now + FADE_OUT_S);
    s.onended = () => g.disconnect();
  },
};
