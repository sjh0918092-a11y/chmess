import { ui } from '../content/ko/ui';
import { h } from './dom';

/** One persistent control follows the current screen without resetting the game. */
export function createFullscreenControl(): HTMLElement | null {
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) return null;

  let pending = false;
  const message = h('span', { class: 'fullscreen-message', role: 'status', hidden: true });
  const button = h('button', { class: 'link', type: 'button', 'aria-keyshortcuts': 'F' });
  const control = h('div', { class: 'fullscreen-control' }, button, message);
  const render = () => {
    const active = !!document.fullscreenElement;
    button.textContent = active ? ui.exitFullscreen : ui.fullscreen;
    button.setAttribute('aria-pressed', String(active));
    button.disabled = pending;
  };

  document.addEventListener('fullscreenchange', () => {
    message.hidden = true;
    render();
  });
  const toggle = async () => {
    if (pending) return;
    pending = true;
    message.hidden = true;
    render();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      message.textContent = ui.fullscreenFailed;
      message.hidden = false;
    } finally {
      pending = false;
      render();
    }
  };
  button.addEventListener('click', toggle);
  // F는 어느 화면에서나 전체화면을 켜고 끈다. 한글 입력 상태에서도 먹게 글자가 아니라 키의 자리로 보고, 대화가 키를 막기 전에 받는다.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyF' || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.target instanceof Element && e.target.closest('textarea, select, [contenteditable="true"], input:not([type="range"], [type="checkbox"], [type="radio"])')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    void toggle();
  }, true);
  render();
  return control;
}
