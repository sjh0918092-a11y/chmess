// 음악·효과음이 함께 쓰는 AudioContext 하나와 자동재생 해제.
import { volume, volumeGain, type Channel } from '../store/volume';

let context: AudioContext | null = null;

export function audioContext(): AudioContext | null {
  if (context) return context;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  return context;
}

/** 모든 소리는 음악·효과음 두 출구 가운데 하나로 나간다. 설정의 볼륨은 여기에만 건다. */
const outputs = new WeakMap<BaseAudioContext, Partial<Record<Channel, GainNode>>>();
export function audioOutput(ctx: BaseAudioContext, channel: Channel): GainNode {
  let made = outputs.get(ctx);
  if (!made) outputs.set(ctx, made = {});
  let node = made[channel];
  if (!node) {
    node = made[channel] = ctx.createGain();
    node.gain.value = volumeGain(volume.get(channel));
    node.connect(ctx.destination);
  }
  return node;
}

/** 볼륨을 저장하고, 나오고 있는 소리에도 바로 건다. */
export function setVolume(channel: Channel, level: number) {
  volume.set(channel, level);
  const node = context && outputs.get(context)?.[channel];
  if (context && node) node.gain.setTargetAtTime(volumeGain(volume.get(channel)), context.currentTime, .015);
}

/** 소리를 내기 전에 부른다. 브라우저가 막았으면 첫 클릭·키 입력 때 다시 시도한다(Electron은 자동재생을 허용하므로 바로 풀린다). */
export function wakeAudio(ctx: AudioContext) {
  if (ctx.state === 'running') return;
  void ctx.resume();
  const retry = () => {
    window.removeEventListener('pointerdown', retry, true);
    window.removeEventListener('keydown', retry, true);
    void ctx.resume();
  };
  window.addEventListener('pointerdown', retry, true);
  window.addEventListener('keydown', retry, true);
}

/** 음원을 받아 디코딩한다. 같은 주소는 한 번만. */
const buffers = new Map<string, Promise<AudioBuffer | null>>();
export function loadBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url);
  if (!p) {
    p = fetch(url).then((r) => r.arrayBuffer()).then((d) => ctx.decodeAudioData(d)).catch(() => null);
    buffers.set(url, p);
  }
  return p;
}
