/** btn_dry.wav의 두 타격. 앞 무음과 두 타격 사이의 간격은 입력 타이밍으로 바꾼다. */
export const BUTTON_DOWN_AT = .356, BUTTON_UP_AT = .676;
export type ButtonPhase = 'down' | 'up';

/** 잔향 시작은 매끄럽게, 끝은 0으로 내려가는 지수 곡선. */
export function buttonTail(t: number): number {
  const k = Math.max(0, Math.min(1, t)), end = Math.exp(-6);
  return (Math.exp(-6 * k * k) - end) / (1 - end);
}

/** 원음은 보존하고, 누름·복귀를 독립적으로 재생할 버퍼를 한 번 만든다. */
export function splitButtonSound(ctx: BaseAudioContext, original: AudioBuffer): Record<ButtonPhase, AudioBuffer> {
  const cut = (start: number, end: number, fadeAt: number) => {
    const from = Math.round(start * original.sampleRate), length = Math.round(end * original.sampleRate) - from;
    const out = ctx.createBuffer(original.numberOfChannels, length, original.sampleRate);
    const fade = Math.round(fadeAt * original.sampleRate), attack = Math.round(.002 * original.sampleRate);
    for (let channel = 0; channel < out.numberOfChannels; channel++) {
      const source = original.getChannelData(channel), target = out.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const gain = i < fade ? 1 : buttonTail((i - fade) / (length - 1 - fade));
        target[i] = source[from + i] * Math.min(1, i / attack) * gain;
      }
    }
    return out;
  };
  return {
    down: cut(BUTTON_DOWN_AT, BUTTON_UP_AT, .07),
    up: cut(BUTTON_UP_AT, original.duration, .10),
  };
}

/** 쇠 단추가 최소 눌림 시간을 유지하면, 복귀 소리도 같은 때까지 기다린다. */
const releaseAt = new WeakMap<HTMLButtonElement, number>();
export function holdButtonSound(button: HTMLButtonElement, until: number) { releaseAt.set(button, until); }
export function buttonReleaseDelay(button: HTMLButtonElement): number {
  return Math.max(0, (releaseAt.get(button) ?? 0) - performance.now());
}
