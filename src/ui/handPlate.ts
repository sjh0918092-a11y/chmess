// 절단의 해부도: 동판화로 새긴 두 손(assets/hand-parts/plate.png). 잘린 손가락은 단면과 점선 윤곽으로 바꿔 합친다.
import { FINGER_COUNT } from './handPartsLayout';

/** 그림에 담긴 비트(art-source/hands/engrave.py) */
const WHOLE = 1, CUT = 2, GHOST = 4, BODY = 8, STUMP = 16;
/** 합친 점: 비움, 종이, 먹 */
export const NONE = 0, PAPER = 1, INK = 2;

export interface HandPlate { width: number; height: number; bits: Uint8Array; owner: Uint8Array }

export function readHandPlate({ width, height, data }: { width: number; height: number; data: Uint8ClampedArray }): HandPlate {
  const bits = new Uint8Array(width * height), owner = new Uint8Array(width * height);
  for (let i = 0; i < bits.length; i++) { bits[i] = data[i * 4]; owner[i] = data[i * 4 + 1]; }
  return { width, height, bits, owner };
}

/** present에 없는 손가락을 자른 그림. 선과 살 둘레 한 점은 종이로 비워 구김과 섞이지 않게 한다 */
export function composeHands({ width, height, bits, owner }: HandPlate, present: (finger: number) => boolean): Uint8Array {
  const out = new Uint8Array(width * height), left = Array.from({ length: FINGER_COUNT + 1 }, (_, i) => i === 0 || present(i - 1));
  const kept = (i: number) => left[owner[i]] ? bits[i] & (WHOLE | BODY) : bits[i] & (CUT | GHOST | STUMP);
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i++) if (kept(i))
    for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) out[v * width + u] = PAPER;
  for (let i = 0; i < out.length; i++) if (kept(i) & (WHOLE | CUT | GHOST)) out[i] = INK;
  return out;
}

/** 잘려 나가는 손가락 하나만 */
export function pieceOfHand({ width, height, bits, owner }: HandPlate, finger: number): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let i = 0; i < out.length; i++) if (owner[i] === finger + 1 && bits[i] & BODY && !(bits[i] & STUMP)) out[i] = bits[i] & WHOLE ? INK : PAPER;
  return out;
}
