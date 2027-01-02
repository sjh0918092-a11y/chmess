// 버튼 클릭음. 사용자가 녹음한 버튼 소리("딸깍") 위에, 역시 녹음한 쇳소리를 "딸"과 "깍"에 하나씩 겹친다.
// 크기, 고음, 리버브는 모두 사용자가 들으며 맞춘 값이다.
import buttonUrl from '../assets/sfx/btn_new.wav';
// 쇳소리의 타격을 버튼의 두 타격 자리(0.054초, 0.19초)에 미리 맞춰 놓은 파일이다. 크기도 0dB가 버튼과 같게 맞춰 두었다.
// 둘째 것은 400~2,500Hz의 꼬리를 걷어 냈다. 고음보다 중음이 오래 남으면 소리가 미끄러져 내려가 "퓽" 하고 들린다.
import metalFirstUrl from '../assets/sfx/click-metal-1.wav';
import metalSecondUrl from '../assets/sfx/click-metal-2.wav';
import { audioOutput, loadBuffer } from './audio';
import { ROOM_WET } from './flipReverb';
import { sendRoom } from './popupSound';
import { softenPeaks } from './softenPeaks';

const db = (v: number) => 10 ** (v / 20);
/** 전체 크기(dB). 아래 쇳소리의 크기는 여기에 더한다 */
const CLICK_LEVEL = -7.9;
/** 원음에 대한 잔향의 비율 */
const BUTTON_ROOM = 0;
/** strike는 파일 안의 타격 자리(초), pitch는 높낮이(반음), level은 버튼에 대한 크기(dB), high는 3kHz 위를 깎는 양(dB), room은 잔향의 비율 */
const METALS = [
  { url: metalFirstUrl, strike: .054, pitch: -3, level: 1, high: -6, room: .39 },
  { url: metalSecondUrl, strike: .19, pitch: -5, level: 3, high: -10, room: .6 },
];
// 버튼 소리는 때리는 순간만 뾰족하게 커서 튄다. 그 순간만 5dB쯤 누른다. 녹음 파일은 그대로 둔다.
const CEILING = .33;
// 앞의 무음(초)을 건너뛰어 누르자마자 나게 한다.
const FROM = .016;
// 연달아 눌러도 복사한 소리처럼 들리지 않게, 누를 때마다 높낮이(비율)와 크기(dB)를 이 안에서 조금씩 바꾼다.
const PITCH_SPREAD = .03, LEVEL_SPREAD = 1;
const spread = (amount: number) => (Math.random() * 2 - 1) * amount;

interface Layers { button: AudioBuffer; metals: (AudioBuffer | null)[] }
const layers = new WeakMap<BaseAudioContext, Promise<Layers | null>>();

/** 첫 클릭부터 늦지 않게 미리 부를 수 있다. 쇳소리를 못 불러오면 버튼 소리만 낸다 */
export function loadClick(ctx: AudioContext): Promise<Layers | null> {
  let made = layers.get(ctx);
  if (!made) {
    made = Promise.all([loadBuffer(ctx, buttonUrl), ...METALS.map(({ url }) => loadBuffer(ctx, url))]).then(([original, ...metals]) => {
      if (!original) return null;
      const button = ctx.createBuffer(original.numberOfChannels, original.length, original.sampleRate);
      const channels = Array.from({ length: original.numberOfChannels }, (_, c) => button.getChannelData(c));
      channels.forEach((data, c) => data.set(original.getChannelData(c)));
      softenPeaks(channels, original.sampleRate, CEILING);
      return { button, metals };
    });
    layers.set(ctx, made);
  }
  return made;
}

function filter(ctx: BaseAudioContext, type: BiquadFilterType, hz: number, gain: number, q = 1): BiquadFilterNode {
  const node = ctx.createBiquadFilter();
  node.type = type; node.frequency.value = hz; node.gain.value = gain; node.Q.value = q;
  return node;
}

export async function playClick(ctx: AudioContext) {
  const loaded = await loadClick(ctx);
  if (!loaded) return;
  // 세 소리의 타격이 어긋나지 않게 높낮이와 크기를 함께 바꾸고, 같은 순간에 시작한다.
  const at = ctx.currentTime, pitch = 1 + spread(PITCH_SPREAD), base = CLICK_LEVEL + spread(LEVEL_SPREAD);
  const layer = (buffer: AudioBuffer, tone: BiquadFilterNode[], level: number, room: number, rate = 1, from = FROM) => {
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer; source.playbackRate.value = pitch * rate;
    gain.gain.value = db(base + level);
    tone.reduce<AudioNode>((from, to) => from.connect(to), source).connect(gain).connect(audioOutput(ctx, 'effects'));
    const send = sendRoom(ctx, gain, room / ROOM_WET);
    source.onended = () => { source.disconnect(); gain.disconnect(); send.disconnect(); };
    source.start(at, from);
  };
  // 튀는 두 곳(1.3kHz, 5kHz 위)만 가볍게 누르고 저음을 조금 받친다. 더 깎으면 쇳소리가 죽어 뽁뽁이처럼 들린다.
  layer(loaded.button, [filter(ctx, 'peaking', 250, 2, .8), filter(ctx, 'peaking', 1300, -2.5, 1.2), filter(ctx, 'highshelf', 5000, -5)], 0, BUTTON_ROOM);
  METALS.forEach(({ strike, pitch: semitones, level, high, room }, i) => {
    const buffer = loaded.metals[i], rate = 2 ** (semitones / 12);
    // 낮추면 느리게 재생되어 타격이 밀리므로, 그만큼 뒤에서부터 읽어 버튼의 타격과 계속 겹치게 한다.
    if (buffer) layer(buffer, [filter(ctx, 'highshelf', 3000, high)], level, room, rate, strike - rate * (strike - FROM));
  });
}
