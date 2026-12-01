import { ui } from '../content/ko/ui';
import { h } from './dom';

/** One persistent control follows the current screen without resetting the game. */
export function createFullscreenControl(): HTMLElement | null {
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) return null;

  let pending = false;
  const message = h('span', { class: 'fullscreen-message', role: 'status', hidden: true });
  const button = h('button', { class: 'link', type: 'button' });
  const control = h('div', { class: 'fullscreen-control' }, button, message);
  const render = () => {
    const active = !!document.fullscreenElement;
    button.textContent = active ? ui.exitFullscreen : ui.fullscreen;
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? ui.exitFullscreenHint : ui.fullscreen;
    button.disabled = pending;
  };

  document.addEventListener('fullscreenchange', () => {
    message.hidden = true;
    render();
  });
  button.addEventListener('click', async () => {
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
  });
  render();
  return control;
}
