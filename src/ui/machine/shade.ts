// 판과 기계 위에 함께 얹는 어둠(비네트). 가운데가 타원으로 밝고 화면 끝으로 갈수록 검어진다. 목차와 같은 크기, 같은 세기다.
import { h } from '../dom';
import { threshold } from '../photoBoard';

/**
 * 배경의 점을 가라앉히는 정도. 점과 바탕 사이를 원래 톤으로 이만큼 메운다(0이면 두 색의 점, 1이면 매끈한 명암).
 * 큰 화면에서는 점이 하나씩 보여, 어두운 배경도 자글거리며 눈을 끈다. 판과 글자, 버튼의 점은 그대로 둔다
 */
export const CALM = .65;
/** 밝은 타원의 가로·세로 반지름(시안의 100픽셀이 1)과, 거기서 완전히 검어지기까지의 거리(반지름에 대한 비율) */
const RADIUS = [4, 2.84] as const, FADE = 1.2;
/** 8×8 점무늬의 문턱값 */
const FINE = Float32Array.from({ length: 64 }, (_, i) => { const x = i & 7, y = i >> 3; return threshold(x, y) - 3 / 128 + [[0, .5], [.75, .25]][y >> 2][x >> 2] / 16; });

/** 가운데에서 (x, y)만큼 떨어진 자리가 밝은 타원의 몇 배 밖인지. 1이면 타원의 가장자리다 */
export const ring = (x: number, y: number) => ((Math.abs(x) / RADIUS[0]) ** 2.6 + (Math.abs(y) / RADIUS[1]) ** 2.6) ** (1 / 2.6);
/** 그 자리의 빛(1~0). open은 타원을 몇 배로 넓혔는지 */
export function shadeAt(q: number, open: number): number {
  const k = Math.min(1, Math.max(0, (q / open - 1) / FADE));
  return 1 - k * k * k * (k * (6 * k - 15) + 10);
}

export function createShade() {
  const canvas = h('canvas', { class: 'shade', 'aria-hidden': 'true' }), context = canvas.getContext('2d')!;
  let far = new Float32Array(0), drawn = 0;
  return {
    el: canvas,
    /** 기계의 점과 같은 자리에 맞춘다. unit은 1단위가 몇 점인지 */
    resize(width: number, height: number, unit: number, style: CSSStyleDeclaration) {
      canvas.width = width; canvas.height = height; drawn = 0;
      for (const key of ['width', 'height', 'left', 'top'] as const) canvas.style[key] = style[key];
      far = new Float32Array(width * height);
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) far[y * width + x] = ring((x + .5 - width / 2) / unit, (y + .5 - height / 2) / unit);
    },
    draw(open: number) {
      if (open === drawn) return;
      drawn = open;
      const { width, height } = canvas, ink = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--machine-dark').trim().slice(1), 16);
      const image = context.createImageData(width, height), pixels = new Uint32Array(image.data.buffer), color = ((ink & 255) << 16 | (ink & 0xff00) | ink >> 16) >>> 0;
      for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) if (far[i] > open) {
        const light = shadeAt(far[i], open), dark = CALM * (1 - light) + (light < FINE[(y & 7) << 3 | x & 7] ? 1 - CALM : 0);
        pixels[i] = (Math.round(dark * 255) << 24 | color) >>> 0;
      }
      context.putImageData(image, 0, 0);
    },
  };
}
