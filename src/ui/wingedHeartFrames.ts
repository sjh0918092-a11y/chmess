// 승인본은 20fps, 14.4초. 각 동작은 같은 시계에서 독립적으로 반복한다.
export const TICK_MS = 50;
export const LOOP_TICKS = 288;
const pulse = [1, 2, 3, 3, 2, 1, 1, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0];
const floatY = [6, 7, 4, -1, -6, -7, -4, 1];
const blink = [3, 2, 1, 0, 1, 2, 3];

// 정면(4)에서만 눈을 감는다. 시선 이동과 깜빡임 사이에는 정면 구간을 둔다.
function eyeTrack(start: number, glance: [number, number][], close: number) {
  const track = new Uint8Array(LOOP_TICKS).fill(4);
  let end = start;
  for (const [frame, duration] of glance) {
    track.fill(frame, end, end + duration);
    end += duration;
  }
  track.set(blink, close);
  return track;
}
const eyes = [
  eyeTrack(44, [[7, 9], [8, 3]], 175),
  eyeTrack(142, [[11, 10]], 259),
  eyeTrack(225, [[6, 3], [7, 8]], 91),
];

export function wingedHeartFrame(ms: number) {
  const t = Math.floor(Math.max(0, ms) / TICK_MS) % LOOP_TICKS;
  return {
    gear: Math.floor(t / 4) % 3,
    halo: Math.floor(t / 2) % 6,
    heart: pulse[t % pulse.length],
    wing: Math.round(1 + Math.cos(2 * Math.PI * t / 24)),
    y: floatY[Math.floor(t / 3) % floatY.length],
    eyes: eyes.map(track => track[t]),
  };
}
