// 런에서 깊이 내려갈수록 팔레트가 통째로 초록에서 인디고로 가라앉는다. 색의 원본은 styles/main.css의 --tone-*이고,
// 여기서는 그 색들의 색상각, 밝기, 채도만 깊이에 맞춰 고르게 옮긴다(OKLab). 뼈와 흰 글자는 원래 밝은색으로 남는다.
type Triple = [number, number, number];

/** 가장 깊은 곳(1)에서의 색상각(도), 채도의 배율, 중간 밝기를 낮추는 양 */
const DEEP = { hue: 276, chroma: 1.22, dim: .055 };
/** 모든 색을 같은 색조로 돌리면 색유리를 댄 것처럼 보이므로, 깊이 by까지 채도를 to배로 줄여 잿빛에 가깝게 한다 */
const MUTE = { to: .5, by: .3 };

const toLinear = (v: number) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const fromLinear = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055; };
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function toLab(hex: string): Triple {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map((v) => toLinear(v / 255));
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function toHex([L, a, b]: Triple): string {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return `#${[4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
    .map((v) => Math.round(fromLinear(v) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** 바탕색의 색상각. 모든 색이 여기서 출발해 같은 각도만큼 돈다 */
const START = 124.9;
/** 깊이 depth(0~1)에서의 색. 0이면 그대로다 */
export function sink(hex: string, depth: number): string {
  if (!depth) return hex;
  const [L, a, b] = toLab(hex), middle = clamp((L - .18) / .2) * clamp((.92 - L) / .2), pale = clamp((L - .66) / .08);
  const chroma = Math.hypot(a, b) * (1 + (DEEP.chroma - 1) * depth * middle) * (1 - (1 - MUTE.to) * clamp(depth / MUTE.by)), angle = (START + (DEEP.hue - START) * depth) * Math.PI / 180;
  const moved: Triple = [L - DEEP.dim * depth * middle, chroma * Math.cos(angle), chroma * Math.sin(angle)];
  return toHex(moved.map((v, i) => v * (1 - pale) + [L, a, b][i] * pale) as Triple);
}

let tones: [string, string][] | null = null;
/** 화면 전체의 색을 깊이에 맞춘다. 그림들은 만들어질 때 색을 읽으므로, 새 화면을 만들기 전에 부른다 */
export function setDepth(depth: number) {
  const root = document.documentElement;
  if (!tones) {
    if (!depth) return;
    const style = getComputedStyle(root);
    tones = (style.getPropertyValue('--tones').match(/[\w-]+/g) ?? []).map((name) => [`--tone-${name}`, style.getPropertyValue(`--tone-${name}`).trim()]);
  }
  for (const [name, hex] of tones) if (depth) root.style.setProperty(name, sink(hex, depth)); else root.style.removeProperty(name);
}
