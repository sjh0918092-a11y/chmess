// 옆에서 본 톱니바퀴. 판을 뒤집는 굴대의 피니언(machine/machine.ts의 ROD)과 같은 이 모양, 빛, 쇠 얼룩을 점 단위로 셈한다.
import { ADDENDUM, DEDENDUM, PRESSURE, THICK } from './machine/crown';
import { M } from './machine/shapes';

const { PI, abs, acos, atan2, floor, hypot, max, min, sqrt, tan } = Math;
const LIGHT = [.747, .336, .579] as const, ALBEDO = .62, clamp = (v: number) => min(1, max(0, v)), fract = (v: number) => v - floor(v);
function hash(x: number, y: number): number { let a = fract(x * 123.34), b = fract(y * 456.21); const d = a * (a + 45.32) + b * (b + 45.32); a += d; b += d; return fract(a * b); }
function noise(x: number, y: number): number {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t;
}
function rust(x: number, y: number): number { let a = .5, r = 0; for (let i = 0; i < 5; i++) { r += a * noise(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 7.1; a *= .5; } return r / .97; }

/** 폭 width, 높이 high점으로 보이는 톱니의 밝기(0~1, 위 줄부터). 이 끝이 위아래에 꼭 닿는다. turn이 커지면 앞면이 위로 간다.
 *  얼룩은 이 repeat개마다 되풀이되어, 그만큼 돌면 처음과 똑같다 */
export function sideGear(width: number, high: number, teeth: number, turn: number, repeat: number, seed: number): Float32Array {
  const pitch = M * teeth / 2, R = pitch + ADDENDUM * M, unit = R * 2 / high, half = PI / teeth, base = tan(PRESSURE) - PRESSURE, out = new Float32Array(width * high);
  const solid = (y: number, z: number) => { // 안쪽이 음수
    const r = hypot(y, z), a = atan2(y, z) - turn + half, d = a - floor(a / (2 * half)) * 2 * half - half, k = acos(min(1, pitch * Math.cos(PRESSURE) / r));
    return min(r - pitch + DEDENDUM * M, max(r - pitch - ADDENDUM * M, (abs(d) - half * THICK - base + tan(k) - k) * r));
  };
  for (let j = 0; j < high; j++) {
    const y = R - (j + .5) * unit;
    let z = sqrt(max(0, R * R - y * y)), hit = false;
    for (let i = 0; i < 96 && z >= 0; i++) { if (solid(y, z) <= .001) { hit = true; break; } z -= R / 96; }
    if (!hit) continue;
    const e = .004; let ny = solid(y + e, z) - solid(y - e, z), nz = solid(y, z + e) - solid(y, z - e); const size = hypot(ny, nz) || 1; ny /= size; nz /= size;
    let shadow = 0; for (let k = 1; k < 9; k++) if (solid(y + LIGHT[1] * k * .018, z + LIGHT[2] * k * .018) < -.002) shadow = 1;
    const span = repeat * 2 * half, round = atan2(y, z) - turn + half, along = (round - floor(round / span) * span) * pitch;
    for (let i = 0; i < width; i++) {
      const x = (i + .5) * unit, nx = .8 * (clamp(1 - (width * unit - x) / .022) - clamp(1 - x / .022)), n = hypot(nx, 1);
      const grain = clamp((rust(x * 3.2 + seed * 17.3, along * 3.2 + seed * 17.3) - .5) * 2.3 + .47);
      const lit = ALBEDO * (.45 + .55 * grain) * (.05 + .955 * max(0, (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / n) * (1 - .85 * shadow));
      out[j * width + i] = clamp((lit ** (1 / 2.2) - .11) / .52);
    }
  }
  return out;
}
