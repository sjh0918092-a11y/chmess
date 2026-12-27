// 기계(machine.ts)와 같은 점 크기, 같은 자리. 레벨 화면의 물건은 모두 이 눈금 위에 찍는다.
import { unitSize } from '../machine/machine';
import type { Box } from './paint';

export interface Grid {
  /** 점 하나의 물리 픽셀과 CSS 픽셀 */
  device: number; dot: number;
  /** 화면의 크기(점)와 첫 점의 자리(CSS 픽셀) */
  width: number; height: number; left: number; top: number;
  screen: { width: number; height: number; unit: number };
  /** 요소가 차지하는 점 */
  box(node: Element): Box;
}

export function dotGrid(): Grid {
  const dpr = window.devicePixelRatio || 1, unit = unitSize(window.innerWidth, window.innerHeight), device = Math.max(2, Math.round(unit * dpr / 50)), dot = device / dpr;
  const width = Math.ceil(window.innerWidth * dpr / device), height = Math.ceil(window.innerHeight * dpr / device);
  const left = Math.round((window.innerWidth * dpr - width * device) / 2) / dpr, top = Math.round((window.innerHeight * dpr - height * device) / 2) / dpr;
  const box = (node: Element): Box => { const r = node.getBoundingClientRect(); return { x0: Math.round((r.left - left) / dot), y0: Math.round((r.top - top) / dot), x1: Math.round((r.right - left) / dot), y1: Math.round((r.bottom - top) / dot) }; };
  return { device, dot, width, height, left, top, screen: { width, height, unit: unit * dpr / device }, box };
}
