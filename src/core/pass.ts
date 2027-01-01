// 두는 대신 차례를 넘기는 수(동전과 클러치). 게임마다 규칙을 따로 만들지 않고, 국면의 차례만 바꾼다.
import type { AnyFamily, Player } from './types';

export const PASS = { pass: true } as const;
export const isPass = (m: unknown): boolean => !!m && typeof m === 'object' && (m as { pass?: unknown }).pass === true;

export const playMove = (family: AnyFamily, s: unknown, m: unknown): unknown => (isPass(m) ? { ...(s as object), turn: (1 - family.toMove(s)) as Player } : family.play(s, m));
export const effectOf = (family: AnyFamily, before: unknown, m: unknown, after: unknown) => (isPass(m) ? null : family.effect?.(before, m, after) ?? null);
/** 기보에는 체스처럼 --로 적는다 */
export const moveLabel = (family: AnyFamily, s: unknown, m: unknown): string => (isPass(m) ? '--' : family.label(s, m));
