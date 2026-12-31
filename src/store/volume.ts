// 음악·효과음 볼륨. 0~10이고 10이 원래 음량이다(더 키우면 착수음이 찌그러진다). 진행 초기화로는 지워지지 않는다.
const STORAGE_KEY = 'chmess-volume-v1';
export const VOLUME_MAX = 10;
export type Channel = 'music' | 'effects';
type Levels = Record<Channel, number>;

const clean = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(VOLUME_MAX, Math.round(v))) : VOLUME_MAX;

function load(): Levels {
  let saved: Partial<Record<Channel, unknown>> | null = null;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'); } catch { /* 저장소 사용 불가·깨진 값 */ }
  return { music: clean(saved?.music), effects: clean(saved?.effects) };
}

let levels: Levels | undefined;
const current = () => (levels ??= load());

export const volume = {
  get(channel: Channel): number { return current()[channel]; },
  set(channel: Channel, value: number) {
    levels = { ...current(), [channel]: clean(value) };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(levels)); } catch { /* 무시 */ }
  },
};

/** 칸마다 고르게 작아지는 것처럼 들리게 제곱으로 줄인다(5는 약 −12dB). */
export const volumeGain = (level: number) => (level / VOLUME_MAX) ** 2;
