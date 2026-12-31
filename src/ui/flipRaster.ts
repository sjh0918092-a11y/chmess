// 뒤집히는 철판을 그린다. 화면과 똑같은 해상도로 베낀 면을 원근 투영하므로, 정면에서는 진짜 판과 픽셀까지 같고
// 기우는 만큼만 점들이 눌린다. 그늘은 매끈하게 지기 시작해, 짙어질수록 화면에 고정된 점무늬가 하나씩 배어 나온다.
import { DISTANCE, flipAngle } from './flipGeometry';
import type { SnapshotArea } from './flipSnapshot';

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** 아랫부분의 그늘이 기울수록 위로 퍼지고 정면으로 돌아오면 풀린다. y는 위=0, 아래=1. */
export function flipFaceLight(angle: number, y: number): number {
  const a = angle * Math.PI / 180, tilt = Math.sin(a) ** 2;
  const reach = .2 + .8 * Math.sqrt(tilt), k = clamp((y - 1 + reach) / reach);
  return (.3 + .7 * Math.cos(a)) * (1 - .72 * tilt * k * k * (3 - 2 * k));
}

/** 그늘의 점무늬가 가장 짙을 때의 세기와, 그만큼 짙어지는 어둡기 */
const GRAIN = .5, GRAIN_FULL = .55;
/** 그늘진 점에 남는 빛. cut은 점무늬의 문턱값(0~1). 밝을 때는 어느 점이나 고르게 어두워지고, 어두워질수록 점끼리 갈린다 */
export function flipShade(light: number, cut: number): number {
  const k = clamp((1 - light) / GRAIN_FULL), grain = GRAIN * k * k * (3 - 2 * k);
  return light + (clamp((light - cut) * 4 + .5) - light) * grain;
}

/** 면을 가로로 자른 띠의 수. 띠마다 그늘을 따로 준다 */
const BANDS = 40;
/** 꼭짓점 하나: 화면의 자리(판의 가운데에서 잰 CSS 픽셀), 원근의 배율, 그림의 자리(0~1), 빛 */
const STRIDE = 6;
type Mesh = Float32Array;
/** 옆으로 누운 띠들. 띠의 경계마다 왼쪽과 오른쪽 꼭짓점을 차례로 담는다(triangle strip) */
const strip = (count: number, row: (t: number) => { y: number; near: number; light: number }, width: number): Mesh => {
  const out = new Float32Array((count + 1) * 2 * STRIDE);
  for (let i = 0; i <= count; i++) {
    const t = i / count, { y, near, light } = row(t);
    for (const side of [0, 1]) out.set([(side - .5) * width * near, y * near, near, side, t, light], (i * 2 + side) * STRIDE);
  }
  return out;
};
/** 보는 쪽의 면 */
export function faceMesh(tab: number, width: number, height: number, thick: number): Mesh {
  const angle = flipAngle(tab), a = angle * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), half = thick / 2, d = height * DISTANCE;
  return strip(BANDS, (t) => { const v = (t - .5) * height; return { y: v * c - half * s, near: d / (d + half - v * s - half * c), light: flipFaceLight(angle, t) }; }, width);
}
/** 보는 쪽의 옆면. 앞뒷면이 바뀌어도 두께는 끊기지 않는다 */
export function edgeMesh(tab: number, width: number, height: number, thick: number): Mesh {
  const a = Math.PI * tab, s = Math.sin(a), c = Math.cos(a), half = thick / 2, d = height * DISTANCE, end = s >= 0 ? 1 : -1, rim = end * height / 2;
  const light = (.45 + .55 * Math.abs(s)) * (1 - .45 * s * s);
  return strip(1, (t) => { const z = (half - t * thick) * end; return { y: rim * c - z * s, near: d / (d + half - rim * s - z * c), light }; }, width);
}

/** 면에서 앞으로 불룩한 가로 원통의 자리(면의 폭과 높이에 대한 비율) */
export interface Bulge { x0: number; x1: number; y0: number; y1: number }
/** 튀어나온 높이. 원통 반지름에 대한 비율 */
const RISE = .8, ROUND = 24;
/** 원통의 겉면. 높이는 늘 그대로이고, 기운 만큼만 옆모습으로 드러난다. 앞으로 나온 만큼 커 보이는 것은 셈하지 않아,
 *  멎는 순간 진짜 판의 그림과 저절로 겹친다. 원통을 눌러 맞추면 자리를 잡으며 불룩거린다. 보는 쪽을 등진 띠는 뺀다 */
export function bulgeMesh(tab: number, width: number, height: number, thick: number, b: Bulge): Mesh {
  const angle = flipAngle(tab), a = angle * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), half = thick / 2, d = height * DISTANCE;
  const shade = s * s, radius = (b.y1 - b.y0) / 2, middle = (b.y0 + b.y1) / 2, rise = RISE * radius * height;
  const rows = Array.from({ length: ROUND + 1 }, (_, i) => {
    const turn = (i / ROUND - .5) * Math.PI, t = middle + radius * Math.sin(turn), v = (t - .5) * height, z = half + rise * Math.cos(turn), near = d / (d + half - v * s - half * c);
    // 빛은 위에서 온다. 정면에서는 면과 같은 빛이다
    return { t, y: (v * c - z * s) * near, near, light: flipFaceLight(angle, t) * (1 - shade) + shade * clamp(.3 + .75 * Math.max(0, Math.cos(turn + a))) };
  });
  const seen = rows.filter((r, i) => (rows[i + 1] && rows[i + 1].y > r.y) || (i && r.y > rows[i - 1].y)), out = new Float32Array(seen.length * 2 * STRIDE);
  seen.forEach((r, i) => [b.x0, b.x1].forEach((x, side) => out.set([(x - .5) * width * r.near, r.y, r.near, x, r.t, r.light], (i * 2 + side) * STRIDE)));
  return out;
}

const VERTEX = `#version 300 es
layout(location=0) in vec3 place; layout(location=1) in vec3 look;
uniform vec4 frame; // 판의 가운데(캔버스의 왼쪽 위에서 잰 물리 픽셀), CSS 픽셀당 물리 픽셀, 0
uniform vec2 size;
out vec2 at; out float light;
void main() {
  vec2 p = (frame.xy + place.xy * frame.z) / size * 2. - 1.;
  float w = 1. / place.z;
  gl_Position = vec4(p.x * w, -p.y * w, 0., w);
  at = look.xy; light = look.z;
}`;
// 화면의 한 픽셀이 덮는 그림을 나눠 재어 고른다. 정면에서는 모두 같은 픽셀에 떨어져 원래 색 그대로다.
// 점무늬를 고를 때는 빛의 양으로 섞어야 눌려도 원래 밝기로 보인다.
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at; in float light; out vec4 color;
uniform sampler2D picture; uniform vec3 ink; uniform vec3 grid; uniform vec2 size;
const float GRAIN = ${GRAIN.toFixed(3)}, GRAIN_FULL = ${GRAIN_FULL.toFixed(3)};
float bayer(ivec2 p) { float sum = 0., k = .25; for (int i = 0; i < 2; i++, k *= .25, p >>= 1) sum += k * float(((p.x ^ p.y) & 1) * 2 + (p.y & 1)); return sum; }
void main() {
  ivec2 full = textureSize(picture, 0); vec2 across = dFdx(at), down = dFdy(at); vec4 sum = vec4(0.);
  for (int j = 0; j < 8; j++) for (int i = 0; i < 2; i++) {
    vec2 q = at + across * ((float(i) + .5) / 2. - .5) + down * ((float(j) + .5) / 8. - .5);
    vec4 c = texelFetch(picture, clamp(ivec2(floor(q * vec2(full))), ivec2(0), full - 1), 0);
    sum += vec4(c.rgb * c.rgb, c.a);
  }
  sum /= 16.;
  vec2 screen = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  float cut = bayer(ivec2(floor((screen + grid.xy) / grid.z))) + 1. / 32.;
  float k = clamp((1. - light) / GRAIN_FULL, 0., 1.), grain = GRAIN * k * k * (3. - 2. * k);
  float lit = light + (clamp((light - cut) * 4. + .5, 0., 1.) - light) * grain;
  color = vec4(mix(ink * sum.a, sqrt(sum.rgb), lit), sum.a);
}`;

export type FlipFace = WebGLTexture;
export interface FlipRaster {
  el: HTMLCanvasElement;
  /** 면의 그림을 올린다. 다 쓰면 drop으로 치운다 */
  load(picture: HTMLCanvasElement): FlipFace;
  drop(face: FlipFace): void;
  /** 그릴 수 없으면 false */
  paint(face: FlipFace, edge: FlipFace, area: SnapshotArea, thick: number, grid: { dot: number; left: number; top: number }, tab: number, bulge?: Bulge | null): boolean;
  dispose(): void;
}

export function createFlipRaster(el: HTMLCanvasElement, ink: readonly number[]): FlipRaster | null {
  const gl = el.getContext('webgl2', { alpha: true, antialias: true, depth: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader); gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('판 회전 셰이더를 만들지 못했습니다.', gl.getProgramInfoLog(program)); return null; }
  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name), uniforms = { frame: at('frame'), size: at('size'), grid: at('grid') };
  gl.uniform3f(at('ink'), ink[0] / 255, ink[1] / 255, ink[2] / 255);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, STRIDE * 4, i * 12); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    el,
    load(picture) {
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
      for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
      return texture;
    },
    drop(face) { gl.deleteTexture(face); },
    paint(face, edge, area, thick, grid, tab, bulge) {
      if (gl.isContextLost()) return false;
      const dpr = window.devicePixelRatio || 1, width = area.right - area.left, height = area.bottom - area.top;
      // 가까운 쪽 모서리가 가장 넓어질 때까지 들어가는 크기로 한 번만 잡는다
      const near = DISTANCE / (DISTANCE - .5) + .01, padX = Math.ceil(width * (near - 1) / 2 * dpr) + 2, padY = Math.ceil((height * .03 + thick) * dpr);
      const left = Math.round(area.left * dpr) - padX, top = Math.round(area.top * dpr) - padY, wide = Math.round(width * dpr) + padX * 2, high = Math.round(height * dpr) + padY * 2;
      if (el.width !== wide || el.height !== high) { el.width = wide; el.height = high; }
      Object.assign(el.style, { left: `${left / dpr}px`, top: `${top / dpr}px`, width: `${wide / dpr}px`, height: `${high / dpr}px` });
      gl.viewport(0, 0, wide, high);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(uniforms.frame, padX + width * dpr / 2, padY + height * dpr / 2, dpr, 0);
      gl.uniform2f(uniforms.size, wide, high);
      gl.uniform3f(uniforms.grid, left - Math.round(grid.left * dpr), top - Math.round(grid.top * dpr), Math.round(grid.dot * dpr));
      for (const [texture, mesh] of [[edge, edgeMesh(tab, width, height, thick)], [face, faceMesh(tab, width, height, thick)], ...(bulge ? [[face, bulgeMesh(tab, width, height, thick, bulge)] as const] : [])] as const) {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, mesh.length / STRIDE);
      }
      return true;
    },
    dispose() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
