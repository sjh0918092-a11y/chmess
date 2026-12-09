// 고정 가상 해상도 화면. 640×360 좌표계에 배치한 뒤 통째로 정수 물리 배율로 늘인다.
// 화면 크기와 상관없이 배치·비율이 같고, 픽셀 그림과 글자가 고르게 확대된다. 남는 곳은 바탕색 여백이다.
import { h } from './dom';

export const VIRTUAL_WIDTH = 640;
export const VIRTUAL_HEIGHT = 360;

/** 화면(물리 픽셀)에 들어가는 가장 큰 정수 배율. 최소 1. */
export function virtualScale(cssWidth: number, cssHeight: number, dpr: number): number {
  return Math.max(1, Math.min(
    Math.floor(cssWidth * dpr / VIRTUAL_WIDTH), Math.floor(cssHeight * dpr / VIRTUAL_HEIGHT)));
}

export function createVirtualScreen(className: string) {
  const stage = h('div', { class: 'virtual-stage' });
  const el = h('div', { class: `screen virtual-screen ${className}` }, stage);
  let request = 0;

  function layout() {
    request = 0;
    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth, height = window.innerHeight;
    const scale = virtualScale(width, height, dpr);
    // 왼쪽 위 모서리를 물리 픽셀에 맞춰야 가상 1픽셀이 언제나 같은 수의 물리 픽셀이 된다.
    const left = Math.floor((width * dpr - VIRTUAL_WIDTH * scale) / 2) / dpr;
    const top = Math.floor((height * dpr - VIRTUAL_HEIGHT * scale) / 2) / dpr;
    stage.style.transform = `translate(${left}px, ${top}px) scale(${scale / dpr})`;
    stage.dataset.scale = String(scale);
  }
  const schedule = () => { if (!request) request = requestAnimationFrame(layout); };
  window.addEventListener('resize', schedule);
  layout();

  return {
    el,
    stage,
    dispose() {
      cancelAnimationFrame(request);
      window.removeEventListener('resize', schedule);
    },
  };
}
