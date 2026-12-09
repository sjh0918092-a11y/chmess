// 고정 가상 해상도 화면. 640×360 좌표계에 배치한 뒤 화면에 꽉 차게 통째로 늘인다.
// 화면 크기와 상관없이 배치·비율이 같다. 1280×720·1920×1080·2560×1440처럼 딱 맞는 화면에서는 정수배라
// 픽셀이 고르고, 브라우저 창처럼 어중간한 크기에서는 소수 배율이라 픽셀 크기가 조금 들쭉날쭉하다.
// 정수배로만 늘이면 1920×919 창에서 2배에 머물러 화면의 절반 가까이가 여백이 되므로 꽉 채우는 쪽을 택했다.
import { h } from './dom';

export const VIRTUAL_WIDTH = 640;
export const VIRTUAL_HEIGHT = 360;

/** 화면(물리 픽셀)에 꽉 차는 배율. 가상 1픽셀이 물리 몇 픽셀인지이며 소수일 수 있다. */
export function virtualScale(cssWidth: number, cssHeight: number, dpr: number): number {
  return Math.min(cssWidth * dpr / VIRTUAL_WIDTH, cssHeight * dpr / VIRTUAL_HEIGHT);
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
    // 왼쪽 위 모서리를 물리 픽셀에 맞춘다. 정수배일 때 가상 1픽셀이 언제나 같은 수의 물리 픽셀이 된다.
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
