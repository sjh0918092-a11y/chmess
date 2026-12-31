// 레벨 화면의 배경: 판 뒤에서 도는 톱니 기계. 가운데에 가까운 톱니만 밝고 화면 끝은 검다.
// 연구와 연습 대국에서는 멈춰 있고 탭을 바꿀 때만 모든 톱니가 함께 돈다. 도전에서는 기계 전체가 시계처럼 한 칸씩 돈다.
//
// 점 하나가 물리 픽셀 여러 개인 작은 화면에 그려서 키운다. 그리는 순서:
// 가운데의 철판을 뒤집는 장치(drive.ts)는 철판 양옆에 붙어 따로 돈다.
//
//   1 톱니의 그림자 재료(겹마다 어디를 덮는지) → 2 빛을 받은 회색 그림 → 3 판 위의 쇠판에 놓일 톱니(train.ts)와 막대와 틀 → 4 겹마다 드러난 자리 → 5 점무늬
import { h } from '../dom';
import { ADDENDUM, DEDENDUM, PINION, PINION_TEETH, PRESSURE, THICK, crown, crownBand, relief } from './crown';
import { SHAFT, WHEEL_TEETH, placeDrive, shaftAngle, wheelAngle } from './drive';
import { BACK, MIDDLE, RING } from './layout';
import { CALM, createShade } from './shade';
import {
  BACK_SCALE, CRANK_WHEEL, ESCAPE_WHEEL, M, TAB_MS, TICK_MS, TRAVEL,
  anchorOutline, bearingOutline, anchorTilt, crank, circle, escapeOutline, frameOutline, gear, guideOutline, pistonOutline, rackOutline, ringAngle,
  rodOutline, farEase, tabEase, tickEase, type Outline, type Point,
} from './shapes';
import { LONG_TRAIN, cogAngle, type Cog } from './train';

/** 화면에서 1단위(시안의 100픽셀)가 차지하는 CSS 픽셀. 고리가 화면 높이에 맞고, 좁은 화면에서는 폭에 맞춘다 */
export const unitSize = (width: number, height: number) => Math.min(height / 10.8, width / 17.2);
/** 앞 고리의 원점이 화면 가운데에서 떨어진 거리(단위). y는 아래가 + */
const ORIGIN = [-5.37, -5.07] as const;
/** 탭을 한 번 옮길 때 뒤 톱니가 도는 양(시계 칸). 앞 고리의 절반쯤 되는 빠르기이고, 짝수라 멎으면 갈고리가 제자리에 온다 */
const TAB_TICKS = 6;
/** 판 회전과 기계를 함께 그리는 상한. 고주사율 화면에서도 초당 30장만 그린다 */
const FRAME_MS = 1000 / 30;
/** 도전에서 시계가 한 칸 가는 간격(ms)과, 그 한 칸에 앞 고리가 도는 양(탭 이동에 대한 비율) */
const TICK_EVERY = 800, RING_PER_TICK = .15;
/** 도전에서 빛이 넓어지는 데 걸리는 시간, 다 넓어진 뒤 돌기 시작하기까지(ms) */
const WAKE_MS = 560, WAKE_REST = 400;
/** 빛이 닿는 거리. 연구 화면은 양옆 글이 읽히게 좁다 */
const REACH = { study: .45, challenge: .66 } as const;
/** 도전에서는 판 위의 어둠이 이만큼 넓어져 화면 밖으로 물러난다 */
const SHADE_OPEN = 3;
/** 부품 그림의 정밀도: 1단위에 몇 점인지 */
const RESOLUTION = 100;

/** 철판이 비켰을 때 그 뒤로 보이는 깊은 겹의 크기. 멀리 있어 앞의 톱니보다 작다 */
const DEEP_SCALE = .74;
/** 깊은 겹이 철판 자리의 경계에서 스러지는 폭(점) */
const PIT_EDGE = 14;
/** 뒤집히는 철판의 윤곽을 이루는 점의 수(많아야) */
const PLATE_POINTS = 8;

export interface Box { left: number; top: number; right: number; bottom: number }
export interface Lighting {
  /** 판이 올라앉은 철판의 자리(CSS 픽셀). 둘레와 뒤가 그늘진다 */
  board: Box;
  /** 철판을 탭 값만큼 뒤집고, 그때 가리는 다각형(점 PLATE_POINTS개까지)을 돌려준다. 철판과 톱니가 같은 장면에 같은 값으로 움직인다. 그늘이 이 모양을 따라가 뒤의 톱니가 드러난다. 돌고 있지 않으면 null */
  covers(tab: number): readonly Point[] | null;
  /** 글이 놓여 뒤를 어둡게 누를 자리 */
  words: Box | null;
}
/** 탭의 쇠판의 아래 끝이 화면 가운데에서 올라간 높이(단위) */
export const TRAIN_FOOT = 3.5;
/** 점 단위의 네모. 오른쪽과 아래 끝은 들어가지 않는다 */
interface Dots { x0: number; y0: number; x1: number; y1: number }
export interface Train {
  /** 막대를 미는 톱니들 */
  cogs: readonly Cog[];
  /** 줄이는 비율. 화면 가운데의 세로줄과 높이 TRAIN_FOOT을 붙들고 줄인다 */
  fit(): number;
  /** 화면에서 받아 갈 자리 */
  area(): Dots;
  /** 다시 그릴 때마다 부른다. 점마다 [톱니의 밝기, 막대와 틀의 밝기, 0, 덮는 정도]이고 맨 아래 줄부터 담겨 있다 */
  paint(pixels: Uint8Array, area: Dots): void;
}
export interface Machine {
  el: HTMLElement;
  /** 판 위, 글 아래에 얹을 어둠 */
  shade: HTMLElement;
  light(next: Lighting): void;
  /** 탭 틀을 왼쪽(0)이나 오른쪽(1)으로 옮긴다 */
  /** side는 판의 앞뒤, at은 막대가 서는 탭의 차례다. 탭이 셋이어도 판은 한 번에 한 번만 뒤집힌다 */
  setTab(side: 0 | 1, animate: boolean, at?: number): void;
  /** 탭의 톱니와 막대는 판 위의 쇠판(side/header.ts) 앞에 놓이므로 배경에 그리지 않고 건넨다. null이면 그리지 않는다 */
  train(next: Train | null): void;
  /** 도전: 빛이 넓어지고 기계가 돌기 시작한다 */
  wake(): void;
  /** 바로 멈춘다. settle이면 돌던 한 칸을 마저 돌고 걸린다 */
  stop(settle: boolean): void;
  /** 멈추고 연구 화면의 빛으로 바로 돌아간다 */
  rest(): void;
  dispose(): void;
}

const VERTEX = `#version 300 es
in vec2 corner; uniform vec4 box; uniform vec4 place; uniform vec2 screen; out vec2 local; out vec2 uv;
void main() {
  uv = corner; local = mix(box.xy, box.zw, corner);
  vec2 p = local * place.w; float c = cos(place.z), s = sin(place.z);
  vec2 at = place.xy + vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  gl_Position = vec4(at * screen, 0., 1.);
}`;
const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float value(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, r = 0.; for (int i = 0; i < 5; i++) { r += a * value(p); p = p * 2.03 + 7.1; a *= .5; } return r / .97; }
`;
/** 1. 부품이 덮는 자리만 */
const COVER = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D part; out vec4 color;
void main() { color = vec4(texture(part, uv).a); }`;
/** 2·3. 오른쪽 위에서 빛을 받은 부품. above는 위 겹이 이 겹에 그림자를 드리우는 거리(고리, 중간, 맨 뒤) */
const SHADE = `#version 300 es
precision highp float; in vec2 local; in vec2 uv;
uniform sampler2D part, cover, front; uniform vec4 place, seed; uniform vec2 screen, texel; uniform float albedo, wall; uniform vec2 over; uniform vec3 above; uniform vec4 pit; uniform float within;
out vec4 color;
${NOISE}
const vec3 LIGHT = vec3(.747, .336, .579);
void main() {
  vec4 t = texture(part, uv); float a = mix(t.a, 1., wall); vec3 n = vec3(0, 0, 1);
  vec2 e = min(gl_FragCoord.xy - pit.xy, pit.zw - gl_FragCoord.xy);
  if (within != 0.) { float s = smoothstep(0., ${PIT_EDGE}., min(e.x, e.y)); a *= within > 0. ? s : 1. - s; } // 철판 뒤(pit)에만, 또는 밖에만 보인다. 경계에서는 스러진다
  if (wall < .5) {
    vec2 g = vec2(texture(part, uv + vec2(texel.x, 0)).r - texture(part, uv - vec2(texel.x, 0)).r + texture(part, uv + vec2(texel.x, 0)).g - texture(part, uv - vec2(texel.x, 0)).g,
      texture(part, uv + vec2(0, texel.y)).r - texture(part, uv - vec2(0, texel.y)).r + texture(part, uv + vec2(0, texel.y)).g - texture(part, uv - vec2(0, texel.y)).g);
    float c = cos(place.z), s = sin(place.z);
    n = normalize(vec3(-.8 * vec2(c * g.x - s * g.y, s * g.x + c * g.y), 1.));
  }
  vec2 here = gl_FragCoord.xy * seed.zw;                      // 그림자는 화면 좌표에서 위 겹을 들여다본다
  vec2 d = LIGHT.xy / LIGHT.z * screen * .5; float shadow = 0.;
  for (float k = .7; k < 1.05; k += .1) {                     // 부품에 두께가 있어 그림자가 길게 이어진다
    vec4 up = above.x > 0. ? texture(cover, here + d * above.x * k) : vec4(0);
    shadow = max(shadow, max(up.r, up.g));
    if (above.y > 0.) shadow = max(shadow, texture(cover, here + d * above.y * k).b);
    if (above.z > 0.) shadow = max(shadow, texture(cover, here + d * above.z * k).a);
  }
  // 철판 장치의 그림자는 물건에 닿은 곳에서 시작해 멀어질수록 옅어진다. 뒤와는 이것으로만 떨어져 보인다
  for (float k = .06; k < 1.; k += .06) {
    if (over.x > 0.) shadow = max(shadow, texture(front, here + d * over.x * k).g * (1. - k * k));
    if (over.y > 0.) shadow = max(shadow, texture(front, here + d * over.y * k).b * (1. - k));
  }
  float grain = clamp((fbm(local * place.w * seed.y + seed.x * 17.3) - .5) * 2.3 + .47, 0., 1.);
  float lit = albedo * mix(.45, 1., grain) * (.05 + .955 * max(0., dot(n, LIGHT)) * (1. - shadow));
  color = vec4(vec3(pow(lit, 1. / 2.2)), a);
}`;
/** 옆에서 본 굴대와 피니언. 앞에서부터 짚어 들어가 처음 닿는 면에 다른 부품과 같은 빛을 준다. rod는 (피치 반지름, 잇수), 잇수가 0이면 홈이 파인 굴대다 */
const ROD = `#version 300 es
precision highp float; in vec2 local;
uniform vec4 box, seed; uniform vec2 rod; uniform float albedo, turn, flat_; out vec4 color;
${NOISE}
const vec3 LIGHT = vec3(.747, .336, .579); const float PI = 3.14159265, M = ${M.toFixed(3)}, PRESSURE = ${PRESSURE.toFixed(6)};
float involute(float a) { return tan(a) - a; }
float solid(vec2 p) { // p는 (위, 앞). 안쪽이 음수
  float r = length(p), a = atan(p.x, p.y) - turn;
  if (rod.y < .5) { float d = mod(a + PI / 2., PI) - PI / 2.; return max(r - rod.x, min(.022 - abs(d) * r, r - rod.x + .035)); }
  float half_ = PI / rod.y, d = mod(a + half_, 2. * half_) - half_;
  float wide = half_ * ${THICK} + involute(PRESSURE) - involute(acos(min(1., rod.x * cos(PRESSURE) / r))); // crown.ts의 half와 같은 이
  return min(r - rod.x + ${DEDENDUM} * M, max(r - rod.x - ${ADDENDUM} * M, (abs(d) - wide) * r));
}
void main() {
  float R = rod.x + (rod.y < .5 ? 0. : ${ADDENDUM} * M), z = sqrt(max(0., R * R - local.y * local.y)), hit = 0.;
  if (abs(local.y) >= R) discard;
  for (int i = 0; i < 48; i++) { if (solid(vec2(local.y, z)) <= .001) { hit = 1.; break; } z -= R / 48.; if (z < 0.) break; }
  if (hit < .5) discard;
  if (flat_ > .5) { color = vec4(1.); return; }
  vec2 p = vec2(local.y, z); float e = .004;
  vec2 g = normalize(vec2(solid(p + vec2(e, 0)) - solid(p - vec2(e, 0)), solid(p + vec2(0, e)) - solid(p - vec2(0, e))) + 1e-5);
  float end = smoothstep(.022, .0, box.z - local.x) - smoothstep(.022, .0, local.x - box.x);
  vec3 n = normalize(vec3(end * .8, g));
  float shadow = 0.;
  for (float k = 1.; k < 9.; k++) if (solid(p + LIGHT.yz * k * .018) < -.002) shadow = 1.;
  float round_ = atan(p.x, p.y) - turn;
  float grain = clamp((fbm(vec2(local.x, round_ * rod.x) * seed.y + seed.x * 17.3) - .5) * 2.3 + .47, 0., 1.);
  float lit = albedo * mix(.45, 1., grain) * (.05 + .955 * max(0., dot(n, LIGHT)) * (1. - .85 * shadow));
  color = vec4(vec3(pow(lit, 1. / 2.2)), 1.);
}`;
const FLAT_VERTEX = `#version 300 es
in vec2 corner; void main() { gl_Position = vec4(corner * 2. - 1., 0., 1.); }`;
/** 4. 겹마다 화면에 드러난 자리. r=고리, a=철판을 돌리는 장치 */
const GAPS = `#version 300 es
precision highp float; uniform sampler2D cover, front; out vec4 color;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(cover, p, 0); float ring = step(.45, max(c.r, c.g));
  // 장치는 고리 앞에 있다. 둘레에 선을 두르지 않고, 드리운 그림자로만 뒤와 떨어져 보인다
  vec4 f = texelFetch(front, p, 0); float own = step(.45, max(f.g, f.b));
  color = vec4(ring * (1. - own), 0., 0., own);
}`;
/** 5. 빛과 점무늬. 좌표 q는 시안(1920×1080)의 픽셀이다 */
const DOTS = `#version 300 es
precision highp float; uniform sampler2D tone, gaps; uniform vec2 size; uniform float scale, spread, hasWords;
uniform vec4 words; uniform vec2 plate[${PLATE_POINTS}]; uniform vec3 gear, ink; out vec4 color;
${NOISE}
float rough;
float far(vec4 b, vec2 q) { vec2 d = max(max(b.xy - q, q - b.zw), 0.); return length(d); }
float beyond(vec2 q) { // 철판의 윤곽까지의 거리. 안쪽은 0이다
  float d = 1e9; bool inside = false;
  for (int i = 0, j = ${PLATE_POINTS - 1}; i < ${PLATE_POINTS}; j = i++) {
    vec2 a = plate[i], e = plate[j] - a, w = q - a; d = min(d, length(w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.)));
    if ((a.y > q.y) != (plate[j].y > q.y) && w.x < e.x * w.y / e.y) inside = !inside;
  }
  return inside ? 0. : d;
}
float glow(float d, float width, float r) { float e = clamp((d + rough * r * clamp(d / 24., 0., 1.)) / width, 0., 1.); return 1. - e * e * (3. - 2. * e); }
float bayer(ivec2 p, int n) { float r = 0., k = .25; for (int i = 0; i < n; i++) { int x = p.x & 1, y = p.y & 1; r += k * float((x ^ y) * 2 + y); k *= .25; p >>= 1; } return r; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), dot = ivec2(p.x, int(size.y) - 1 - p.y);
  vec2 q = (vec2(dot) + .5 - size * .5) * scale + vec2(960, 540);
  rough = (fbm(q / 60.) - .5) * 5.;
  vec4 m = texelFetch(gaps, p, 0);
  float v = clamp((texelFetch(tone, p, 0).r - .11) / .52, 0., 1.);
  float own = step(.5, m.a), gear_ = max(m.r, own);
  vec2 o = abs(q - vec2(960, 545)) / vec2(608, 600);
  float r = pow(pow(o.x, 2.6) + pow(o.y, 2.6), 1. / 2.6) + rough * .03, lit = exp(-pow(max(r - .6, 0.) / spread, 2.3));
  if (gear_ < .5) v = pow(v, 1. - .38 * clamp(lit * 2.4, 0., 1.));
  v *= lit;
  float dark = max(hasWords * glow(far(words, q), 60., 10.), glow(beyond(q), 70., 14.)); // 철판이 뒤와 둘레에 그늘을 드리운다
  v *= 1. - (own > .5 ? .2 : .97) * dark; // 철판을 받치는 장치까지 그늘에 묻히면 철판이 떠 보인다
  bool on = v > bayer(dot, 3) + 1. / 128.;
  color = vec4(mix(ink, gear, clamp(mix(on ? 1. : 0., v, ${CALM}), 0., 1.)), 1.); // 톱니의 점은 가라앉힌다
}`;

interface Part { texture: WebGLTexture; box: [number, number, number, number]; texel: [number, number] }

/** 윤곽을 그려 높이 그림을 만든다. r=깎인 모서리, g=가운데 테의 모서리, a=덮는 자리. carve를 주면 그 자리(x, y)의 높이(0~1)만큼 깎고, 0이면 뚫는다 */
function bake(plate: Outline, hub: Outline | null, carve?: (x: number, y: number) => number): { pixels: Uint8Array; width: number; height: number; box: Part['box'] } {
  const pad = .05, xs = plate[0].map((p) => p[0]), ys = plate[0].map((p) => p[1]);
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
  const width = Math.ceil((Math.max(...xs) + pad - x0) * RESOLUTION), height = Math.ceil((Math.max(...ys) + pad - y0) * RESOLUTION);
  const draw = (outline: Outline): Float32Array => {
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.scale(RESOLUTION, RESOLUTION); context.translate(-x0, -y0);
    context.beginPath();
    for (const ring of outline) { ring.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y))); context.closePath(); }
    context.fill('evenodd');
    const data = context.getImageData(0, 0, width, height).data, alpha = new Float32Array(width * height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
    return alpha;
  };
  const soften = (a: Float32Array): Float32Array => {
    for (const step of [1, width]) {
      const b = new Float32Array(a.length);
      for (let i = 0; i < a.length; i++) b[i] = (a[i - step * 2] ?? 0) * .1 + (a[i - step] ?? 0) * .2 + a[i] * .4 + (a[i + step] ?? 0) * .2 + (a[i + step * 2] ?? 0) * .1;
      a = b;
    }
    return a;
  };
  const cover = draw(plate), carved = carve && cover.map((v, i) => (v ? carve(x0 + (i % width + .5) / RESOLUTION, y0 + (Math.floor(i / width) + .5) / RESOLUTION) : 0));
  if (carved) for (let i = 0; i < cover.length; i++) if (!carved[i]) cover[i] = 0;
  const bevel = soften(cover);
  if (carved) for (let i = 0; i < bevel.length; i++) bevel[i] *= carved[i];
  const rim = hub ? soften(draw(hub)) : null;
  const pixels = new Uint8Array(width * height * 4);
  for (let i = 0; i < cover.length; i++) { pixels[i * 4] = bevel[i]; if (rim) pixels[i * 4 + 1] = rim[i]; pixels[i * 4 + 3] = cover[i]; }
  return { pixels, width, height, box: [x0, y0, x0 + width / RESOLUTION, y0 + height / RESOLUTION] };
}

export function createMachine(): Machine | null {
  const canvas = h('canvas', { class: 'machine', 'aria-hidden': 'true' });
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false });
  if (!gl) return null; // 그림이 없으면 검은 바탕으로 둔다
  const shade = createShade();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- 준비 ----------
  function program(vertex: string, fragment: string) {
    const p = gl!.createProgram()!;
    for (const [type, source] of [[gl!.VERTEX_SHADER, vertex], [gl!.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source); gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS) && !gl!.isContextLost()) throw new Error(gl!.getShaderInfoLog(shader) ?? 'shader');
      gl!.attachShader(p, shader);
    }
    gl!.bindAttribLocation(p, 0, 'corner'); gl!.linkProgram(p);
    const found = new Map<string, WebGLUniformLocation | null>();
    return { use: () => gl!.useProgram(p), at: (name: string) => { if (!found.has(name)) found.set(name, gl!.getUniformLocation(p, name)); return found.get(name)!; } };
  }
  type Program = ReturnType<typeof program>;
  const target = () => ({ texture: gl!.createTexture()!, frame: gl!.createFramebuffer()! });
  type Target = ReturnType<typeof target>;

  function build() {
    const quad = gl!.createBuffer();
    gl!.bindBuffer(gl!.ARRAY_BUFFER, quad);
    gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl!.STATIC_DRAW);
    gl!.enableVertexAttribArray(0); gl!.vertexAttribPointer(0, 2, gl!.FLOAT, false, 0, 0);
    gl!.pixelStorei(gl!.UNPACK_ALIGNMENT, 1);
    const part = (plate: Outline, hub: Outline | null = null, carve?: (x: number, y: number) => number): Part => {
      const { pixels, width, height, box } = bake(plate, hub, carve), texture = gl!.createTexture()!;
      gl!.bindTexture(gl!.TEXTURE_2D, texture);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, width, height, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, pixels);
      gl!.generateMipmap(gl!.TEXTURE_2D);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      return { texture, box, texel: [1.5 / width, 1.5 / height] };
    };
    const kinds = (list: readonly (readonly number[])[], ring: boolean) => {
      const made = new Map<number, Part>();
      for (const [z] of list) if (!made.has(z)) { const g = gear(z, ring); made.set(z, part(g.plate, g.hub)); }
      return made;
    };
    /** 살과 가운데 테는 고리의 톱니와 같고, 둘레에 깎은 이가 서 있다 */
    const crowned = (teeth: number) => {
      const { plate, hub } = gear(teeth, true), surface = crown(teeth);
      return part([circle(crownBand(teeth).outer, 160), ...plate.slice(1)], hub, (x, y) => relief(surface(Math.hypot(x, y), Math.atan2(y, x))));
    };
    return {
      cover: program(VERTEX, COVER), shade: program(VERTEX, SHADE), axle: program(VERTEX, ROD), gaps: program(FLAT_VERTEX, GAPS), dots: program(FLAT_VERTEX, DOTS),
      ring: kinds([...RING, ...LONG_TRAIN.map((cog) => [cog.teeth])], true), crowns: { [-1]: crowned(WHEEL_TEETH[-1]), 1: crowned(WHEEL_TEETH[1]) }, bearing: part(bearingOutline()), wheels: kinds([...MIDDLE, ...BACK], false),
      rack: part(rackOutline()), frame: part(frameOutline()), rod: part(rodOutline()), piston: part(pistonOutline()),
      guides: [part(guideOutline(1)), part(guideOutline(-1))], escape: part(escapeOutline()), anchor: part(anchorOutline()),
      covered: target(), front: target(), toned: target(), ahead: target(), gapped: target(),
    };
  }
  let made = build();

  // ---------- 상태 ----------
  let width = 1, height = 1, dot = 1, unit = 100, dpr = 1;
  let light: Lighting | null = null;
  let tab = 0, rack = 0, clock = 0, spread: number = REACH.study;
  let shapesDirty = true, lightDirty = true, frameRequest = 0, disposed = false;
  let nextFrame = 0;
  let sliding: { from: number; to: number; rackFrom: number; rackTo: number; /** 첫 장면을 그린 때. 아직이면 0 */ at: number } | null = null;
  let covers: readonly Point[] | null = null;
  let train: Train | null = null;
  let waking = 0, tickFrom = 0, tickAt = 0, running = false;

  function resize() {
    dpr = window.devicePixelRatio || 1;
    unit = unitSize(window.innerWidth, window.innerHeight);
    dot = Math.max(2, Math.round(unit * dpr / 50));
    width = Math.ceil(window.innerWidth * dpr / dot); height = Math.ceil(window.innerHeight * dpr / dot);
    canvas.width = width; canvas.height = height;
    canvas.style.width = `${width * dot / dpr}px`; canvas.style.height = `${height * dot / dpr}px`;
    // 그림의 가운데를 화면 가운데에 맞춘다. 넘치는 한 점은 바깥으로 나간다
    canvas.style.left = `${Math.round((window.innerWidth * dpr - width * dot) / 2) / dpr}px`; canvas.style.top = `${Math.round((window.innerHeight * dpr - height * dot) / 2) / dpr}px`;
    shade.resize(width, height, unit * dpr / dot, canvas.style);
    for (const t of [made.covered, made.front, made.toned, made.ahead, made.gapped]) {
      gl!.bindTexture(gl!.TEXTURE_2D, t.texture);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, width, height, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl!.TEXTURE_MIN_FILTER, gl!.LINEAR], [gl!.TEXTURE_MAG_FILTER, gl!.LINEAR], [gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE]]) gl!.texParameteri(gl!.TEXTURE_2D, k, v);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, t.frame);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, t.texture, 0);
    }
    shapesDirty = lightDirty = true;
    schedule();
  }

  // ---------- 그리기 ----------
  /** 1단위가 화면 좌표(-1~1)에서 차지하는 크기. 가운데는 화면 한가운데다 */
  const clip = (): [number, number] => [2 * unit * dpr / dot / width, 2 * unit * dpr / dot / height];
  function bind(slot: number, texture: WebGLTexture) { gl!.activeTexture(gl!.TEXTURE0 + slot); gl!.bindTexture(gl!.TEXTURE_2D, texture); }
  function into(t: Target | null) { gl!.bindFramebuffer(gl!.FRAMEBUFFER, t?.frame ?? null); gl!.viewport(0, 0, width, height); }

  /** 부품 하나를 고리 좌표 (x, y)에 돌려 놓는다 */
  function put(p: Program, part: Part, x: number, y: number, angle: number, scale = 1) {
    bind(0, part.texture);
    gl!.uniform4f(p.at('box'), ...part.box);
    gl!.uniform4f(p.at('place'), x + ORIGIN[0], y - ORIGIN[1], angle, scale);
    if (p === made.shade) gl!.uniform2f(p.at('texel'), ...part.texel);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
  }
  /** 철판에 가려져 보이지 않는 톱니인지. 밖으로 보이는 톱니는 철판이 뒤집혀도 그대로 있어야 한다 */
  function hidden(z: number, x: number, y: number) {
    const { left, right, top, bottom } = light!.board, cx = (x + ORIGIN[0]) * unit + window.innerWidth / 2, cy = (ORIGIN[1] - y) * unit + window.innerHeight / 2, r = (z / 2 + ADDENDUM) * M * unit;
    return cx - r > left && cx + r < right && cy > top && cy + r < bottom; // 위로 나온 만큼은 탭과 철판 사이의 어둠에 묻힌다
  }
  function layers(p: Program, layer: (name: 'deep' | 'back' | 'middle' | 'steel' | 'bright' | 'even' | 'odd', draw: () => void) => void, grain: (i: number, size: number) => void) {
    const run = clock + tab * TAB_TICKS; // 뒤 톱니도 탭을 옮길 때와 도전에서 모두 함께 돈다
    // 깊은 겹은 뒤 톱니의 배치를 화면 가운데로 줄인 것이라 저희끼리 물려 있다
    layer('deep', () => MIDDLE.forEach(([z, x, y, phase, w], i) => {
      grain(i + 500, z * .06); put(p, made.wheels.get(z)!, -ORIGIN[0] + (x + ORIGIN[0]) * DEEP_SCALE, ORIGIN[1] + (y - ORIGIN[1]) * DEEP_SCALE, phase + w * run, DEEP_SCALE);
    }));
    layer('back', () => BACK.forEach(([z, x, y, phase, w], i) => { grain(i + 300, z * .1); put(p, made.wheels.get(z)!, x, y, phase + w * run, BACK_SCALE); }));
    layer('middle', () => MIDDLE.forEach(([z, x, y, phase, w], i) => { if (hidden(z, x, y)) return; grain(i + 100, z * .06); put(p, made.wheels.get(z)!, x, y, phase + w * run); }));
    const [, cx, cy, , cw] = MIDDLE[CRANK_WHEEL], arm = crank(cw * run), [, ex, ey, , ew] = MIDDLE[ESCAPE_WHEEL];
    layer('middle', () => { grain(50, 1.6); made.guides.forEach((g) => put(p, g, cx, cy, 0)); });
    layer('bright', () => { grain(51, .6); put(p, made.piston, cx + arm.piston, cy, 0); });
    layer('steel', () => { grain(52, 1.6); put(p, made.rod, cx + arm.x, cy + arm.y, arm.tilt); grain(53, 1.3); put(p, made.escape, ex, ey, ew * run); });
    layer('bright', () => { grain(54, 1.4); put(p, made.anchor, ex, ey + 1, anchorTilt(run)); });
    // 연구 화면에서는 탭만큼, 도전에서는 시계만큼 돈다
    const turn = tab + clock * RING_PER_TICK;
    for (const parity of [0, 1]) layer(parity ? 'odd' : 'even', () => RING.forEach(([z, x, y], i) => {
      if (i % 2 === parity) { grain(i, z * .06); put(p, made.ring.get(z)!, x, y, ringAngle(i, turn)); }
    }));
  }

  /** 철판을 뒤집는 장치. 철판이 뒤집힐 때만 돈다 */
  function drive(plate: Program, rod: Program, layer: (name: 'rod' | 'wheel', draw: () => void) => void, grain: (p: Program, i: number, size: number) => void) {
    const { left, right, top, bottom } = light!.board, y = ORIGIN[1] - ((top + bottom) / 2 - window.innerHeight / 2) / unit;
    const edge = (v: number) => (v - window.innerWidth / 2) / unit - ORIGIN[0];
    const sides = [placeDrive(-1, edge(left)), placeDrive(1, edge(right))];
    const bar = (x0: number, x1: number, radius: number, teeth: number) => {
      const reach = radius + M;
      gl!.uniform4f(rod.at('box'), x0, -reach, x1, reach); gl!.uniform4f(rod.at('place'), ORIGIN[0], y - ORIGIN[1], 0, 1);
      gl!.uniform2f(rod.at('rod'), radius, teeth); gl!.uniform1f(rod.at('turn'), shaftAngle(tab));
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    };
    plate.use();
    layer('wheel', () => sides.forEach((d, i) => { grain(plate, 410 + i, d.teeth * .06); put(plate, made.crowns[d.side], d.wheel, y, wheelAngle(d, tab)); }));
    layer('rod', () => {
      rod.use();
      grain(rod, 400, 1.2); bar(sides[0].pinion[0] - .05, sides[1].pinion[1] + .05, SHAFT, 0);
      sides.forEach((d, i) => { grain(rod, 401 + i, 1); bar(...d.pinion, PINION, PINION_TEETH); });
      plate.use();
      sides.forEach((d, i) => { grain(plate, 404 + i, .8); put(plate, made.bearing, d.bearing, y, 0); });
    });
  }

  function drawShapes() {
    const screen = clip();
    // 겹마다 덮는 자리: r=고리의 짝수 톱니, g=홀수 톱니, b=중간, a=맨 뒤
    into(made.covered);
    gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.enable(gl!.BLEND); gl!.blendEquation(gl!.MAX); gl!.blendFunc(gl!.ONE, gl!.ONE);
    let p = made.cover;
    p.use(); gl!.uniform1i(p.at('part'), 0); gl!.uniform2f(p.at('screen'), ...screen);
    layers(p, (name, draw) => { gl!.colorMask(name === 'even', name === 'odd', name === 'middle' || name === 'steel' || name === 'bright', name === 'back'); draw(); }, () => {});
    gl!.colorMask(true, true, true, true);
    // 장치가 덮는 자리: g=크라운 톱니, b=굴대와 피니언과 받침
    into(made.front); gl!.clear(gl!.COLOR_BUFFER_BIT);
    made.axle.use(); gl!.uniform2f(made.axle.at('screen'), ...screen); gl!.uniform1f(made.axle.at('flat_'), 1);
    drive(made.cover, made.axle, (name, draw) => { gl!.colorMask(false, name === 'wheel', name === 'rod', false); draw(); }, () => {});
    gl!.colorMask(true, true, true, true);

    const shade = (t: Target) => {
      into(t);
      p = made.shade; p.use();
      gl!.uniform1i(p.at('part'), 0); gl!.uniform1i(p.at('cover'), 1); bind(1, made.covered.texture); gl!.uniform1i(p.at('front'), 2); bind(2, made.front.texture); gl!.uniform2f(p.at('over'), 0, 0);
      gl!.uniform2f(p.at('screen'), ...screen); gl!.uniform1f(p.at('wall'), 0);
      gl!.blendEquation(gl!.FUNC_ADD); gl!.blendFuncSeparate(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA, gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    };
    const grain = (i: number, size: number, cells = 3.2) => gl!.uniform4f(p.at('seed'), i, cells / size, 1 / width, 1 / height);
    shade(made.toned);
    gl!.uniform1f(p.at('wall'), 1); gl!.uniform1f(p.at('within'), 0); gl!.uniform1f(p.at('albedo'), .03); gl!.uniform3f(p.at('above'), 1.05, .75, .35); grain(900, 7);
    bind(0, made.rack.texture);
    gl!.uniform4f(p.at('box'), -30, -20, 30, 20); gl!.uniform4f(p.at('place'), 0, 0, 0, 1); gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    gl!.uniform1f(p.at('wall'), 0);
    const { left, top, right, bottom } = light!.board, px = (v: number) => (v - window.innerWidth / 2) * dpr / dot + width / 2, py = (v: number) => (window.innerHeight / 2 - v) * dpr / dot + height / 2;
    gl!.uniform4f(p.at('pit'), px(left), py(bottom), px(right), py(top));
    const look = { deep: [.13, 1.0, .7], back: [.12, .78, .46], middle: [.30, .36, 0], steel: [.85, .1, 0], bright: [.74, .08, 0], even: [.62, 0, 0], odd: [.62, 0, 0] } as const;
    const under = { deep: 1.4, back: 1.0, middle: .6, steel: .34, bright: .32, even: .24, odd: .24 } as const;
    layers(p, (name, draw) => { gl!.uniform1f(p.at('albedo'), look[name][0]); gl!.uniform3f(p.at('above'), look[name][1], look[name][2], 0); gl!.uniform1f(p.at('within'), name === 'deep' ? 1 : name === 'back' ? -1 : 0); gl!.uniform2f(p.at('over'), under[name], under[name]); draw(); }, grain);
    gl!.uniform1f(p.at('within'), 0); gl!.uniform3f(p.at('above'), 0, 0, 0); gl!.uniform1f(p.at('albedo'), look.even[0]);
    made.axle.use(); gl!.uniform1f(made.axle.at('flat_'), 0); gl!.uniform1f(made.axle.at('albedo'), look.even[0]);
    drive(p, made.axle, (name, draw) => { if (name === 'wheel') gl!.uniform2f(p.at('over'), 0, PINION); else { p.use(); gl!.uniform2f(p.at('over'), 0, 0); } draw(); }, (to, i, size) => gl!.uniform4f(to.at('seed'), i, 3.2 / size, 1 / width, 1 / height));

    if (train) {
      // 한 평면에서 맞물려 있어 서로에게 그림자를 드리우지 않는다
      const { x0, y0, x1, y1 } = train.area(), pixels = new Uint8Array((x1 - x0) * (y1 - y0) * 4), s = train.fit();
      const place = (part: Part, x: number, y: number, angle: number) => put(p, part, (x + ORIGIN[0]) * s - ORIGIN[0], (y - ORIGIN[1] - TRAIN_FOOT) * s + TRAIN_FOOT + ORIGIN[1], angle, s);
      shade(made.ahead);
      gl!.clear(gl!.COLOR_BUFFER_BIT); gl!.uniform3f(p.at('above'), 0, 0, 0); gl!.uniform1f(p.at('within'), 0);
      gl!.uniform1f(p.at('albedo'), look.even[0]); gl!.colorMask(true, false, false, true);
      train!.cogs.forEach((cog, i) => { grain(710 + i, cog.teeth * .06); place(made.ring.get(cog.teeth)!, cog.x, cog.y, cogAngle(cog, rack)); });
      gl!.uniform1f(p.at('albedo'), .8); gl!.colorMask(false, true, false, true);
      grain(700, 3.8, 11); place(made.rack, TRAVEL * rack, 0, 0);
      grain(701, 1.8, 11); place(made.frame, TRAVEL * rack, 0, 0);
      gl!.colorMask(true, true, true, true);
      gl!.readPixels(x0, height - y1, x1 - x0, y1 - y0, gl!.RGBA, gl!.UNSIGNED_BYTE, pixels);
      train.paint(pixels, { x0, y0, x1, y1 });
    }
    gl!.disable(gl!.BLEND);

    into(made.gapped);
    p = made.gaps; p.use();
    bind(0, made.covered.texture); bind(2, made.front.texture); gl!.uniform1i(p.at('front'), 2);
    gl!.uniform1i(p.at('cover'), 0);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
  }

  function drawDots() {
    const open = Math.min(1, (spread - REACH.study) / (REACH.challenge - REACH.study));
    shade.draw(1 + (SHADE_OPEN - 1) * open);
    into(null);
    const p = made.dots, theme = getComputedStyle(document.documentElement);
    p.use();
    bind(0, made.toned.texture); bind(1, made.gapped.texture);
    gl!.uniform1i(p.at('tone'), 0); gl!.uniform1i(p.at('gaps'), 1);
    gl!.uniform2f(p.at('size'), width, height);
    // 시안 픽셀로: 화면 가운데가 (960, 540)
    const scale = 100 / unit, cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    const box = (name: string, b: Box) => gl!.uniform4f(p.at(name), (b.left - cx) * scale + 960, (b.top - cy) * scale + 540, (b.right - cx) * scale + 960, (b.bottom - cy) * scale + 540);
    gl!.uniform1f(p.at('scale'), dot / dpr * scale); gl!.uniform1f(p.at('spread'), spread);
    const { left, top, right, bottom } = light!.board, plate = covers ?? [[left, top], [right, top], [right, bottom], [left, bottom]];
    gl!.uniform2fv(p.at('plate'), Array.from({ length: PLATE_POINTS }, (_, i) => plate[Math.min(i, plate.length - 1)]).flatMap(([x, y]) => [(x - cx) * scale + 960, (y - cy) * scale + 540]));
    gl!.uniform1f(p.at('hasWords'), light!.words ? 1 : 0);
    if (light!.words) box('words', light!.words);
    const color = (key: string) => { const n = parseInt(theme.getPropertyValue(key).trim().slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map((v) => v / 255); };
    const paper = color('--machine-light'), far = color('--machine-far');
    gl!.uniform3fv(p.at('ink'), color('--machine-dark'));
    gl!.uniform3fv(p.at('gear'), far.map((v, i) => v + (paper[i] - v) * open)); // 연구에서는 물러나 있다가 도전에서 함께 밝아진다
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
  }

  function frame(now: number) {
    frameRequest = 0;
    if (disposed || gl!.isContextLost()) return;
    // rAF 시각의 작은 오차는 허용하고, 늦어진 장면을 몰아서 그리지는 않는다.
    if (now + .1 < nextFrame) { schedule(); return; }
    nextFrame = now - nextFrame >= FRAME_MS ? now + FRAME_MS : nextFrame + FRAME_MS;
    if (sliding) {
      sliding.at ||= now; // 판을 바꾸느라 늦어진 만큼 앞을 건너뛰지 않게 첫 장면부터 잰다
      const t = now - sliding.at;
      tab = sliding.from + (sliding.to - sliding.from) * tabEase(t);
      rack = sliding.rackFrom + (sliding.rackTo - sliding.rackFrom) * (Math.abs(sliding.rackTo - sliding.rackFrom) > 1.5 ? farEase : tabEase)(t);
      if (t >= TAB_MS) { tab = sliding.to; rack = sliding.rackTo; sliding = null; }
      shapesDirty = true;
    }
    if (waking) {
      const e = Math.min(1, Math.max(0, now - waking) / WAKE_MS);
      spread = REACH.study + (REACH.challenge - REACH.study) * e * e * (3 - 2 * e);
      lightDirty = true;
      if (e === 1) waking = 0;
    }
    if (running || tickAt) {
      if (!tickAt) tickAt = now;
      const t = now - tickAt;
      if (t >= 0) {
        const before = clock;
        clock = tickFrom + tickEase(t);
        if (t >= TICK_MS && !running) { tickFrom = clock = tickFrom + 1; tickAt = 0; }
        else if (t >= TICK_EVERY) { tickFrom += 1; clock = tickFrom; tickAt = now - t > now ? now : tickAt + TICK_EVERY * Math.max(1, Math.floor(t / TICK_EVERY)); }
        if (clock !== before) shapesDirty = true;
      }
    }
    if (light) {
      const before = covers;
      covers = light.covers(tab);
      if (covers || before) lightDirty = true;
      if (shapesDirty) drawShapes();
      if (shapesDirty || lightDirty) drawDots();
      shapesDirty = lightDirty = false;
    }
    if (sliding || covers || waking || running || tickAt) schedule();
  }
  function schedule() { if (!frameRequest && !disposed) frameRequest = requestAnimationFrame(frame); }

  const lost = (e: Event) => e.preventDefault();
  const restored = () => { made = build(); resize(); };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  window.addEventListener('resize', resize);
  resize();

  return {
    el: canvas, shade: shade.el,
    light(next) {
      const a = light?.board, b = next.board;
      if (!a || a.left !== b.left || a.right !== b.right || a.top !== b.top || a.bottom !== b.bottom) shapesDirty = true; // 장치가 철판을 따라간다
      light = next; lightDirty = true; schedule();
    },
    setTab(side, animate, at = side) {
      if ((sliding ? sliding.to : tab) === side && (sliding ? sliding.rackTo : rack) === at) return;
      if (animate && !reduce.matches) sliding = { from: tab, to: side, rackFrom: rack, rackTo: at, at: 0 };
      else { sliding = null; tab = side; rack = at; }
      shapesDirty = true; schedule();
    },
    train(next) { train = next; shapesDirty = true; schedule(); },
    wake() {
      const now = performance.now();
      if (reduce.matches) { spread = REACH.challenge; lightDirty = true; schedule(); return; }
      waking = now; running = true; tickFrom = clock; tickAt = now + WAKE_MS + WAKE_REST;
      schedule();
    },
    stop(settle) {
      running = false;
      if (!settle || tickAt > performance.now()) tickAt = 0; // 도는 중간에 그대로 멎는다
      else if (performance.now() - tickAt >= TICK_MS) { tickFrom = clock; tickAt = performance.now(); }
      schedule();
    },
    rest() {
      running = false; waking = tickAt = 0; tickFrom = clock; spread = REACH.study;
      lightDirty = true; schedule();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameRequest);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      gl!.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove(); shade.el.remove();
    },
  };
}
