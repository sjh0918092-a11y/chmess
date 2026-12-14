// 음악·효과음이 함께 쓰는 AudioContext 하나와 자동재생 해제.
let context: AudioContext | null = null;

export function audioContext(): AudioContext | null {
  if (context) return context;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  return context;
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

/** MP3를 받아 디코딩한다. 같은 주소는 한 번만. */
const buffers = new Map<string, Promise<AudioBuffer | null>>();
export function loadBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url);
  if (!p) {
    p = fetch(url).then((r) => r.arrayBuffer()).then((d) => ctx.decodeAudioData(d)).catch(() => null);
    buffers.set(url, p);
  }
  return p;
}
