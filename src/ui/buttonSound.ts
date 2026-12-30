/** btn_dry.wav의 두 번째 타격만 남겨 버튼이 올라올 때 재생한다. */
const BUTTON_UP_AT = .676;

/** 잔향 시작은 매끄럽게, 끝은 0으로 내려가는 지수 곡선. */
export function buttonTail(t: number): number {
  const k = Math.max(0, Math.min(1, t)), end = Math.exp(-6);
  return (Math.exp(-6 * k * k) - end) / (1 - end);
}

/** 첫 타격을 잘라 내고, 두 번째 타격과 곡선으로 줄어드는 잔향을 한 번 준비한다. */
export function createButtonSound(ctx: BaseAudioContext, original: AudioBuffer): AudioBuffer {
  const from = Math.round(BUTTON_UP_AT * original.sampleRate), length = original.length - from;
  const out = ctx.createBuffer(original.numberOfChannels, length, original.sampleRate);
  const fade = Math.round(.10 * original.sampleRate), attack = Math.round(.002 * original.sampleRate);
  for (let channel = 0; channel < out.numberOfChannels; channel++) {
    const source = original.getChannelData(channel), target = out.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const gain = i < fade ? 1 : buttonTail((i - fade) / (length - 1 - fade));
      target[i] = source[from + i] * Math.min(1, i / attack) * gain;
    }
  }
  return out;
}

/** 쇠 단추가 최소 눌림 시간을 유지하면, 복귀 소리도 같은 때까지 기다린다. */
const releaseAt = new WeakMap<HTMLButtonElement, number>();
export function holdButtonSound(button: HTMLButtonElement, until: number) { releaseAt.set(button, until); }
export function buttonReleaseDelay(button: HTMLButtonElement): number {
  return Math.max(0, (releaseAt.get(button) ?? 0) - performance.now());
}
