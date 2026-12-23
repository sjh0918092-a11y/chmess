import { h } from './dom';
import { portraits, standing, type Face } from './laplace';
import { createSprite } from './sprite';
import { createWingedHeart } from './wingedHeart';

// 'classic'으로 바꾸면 두 화면에서 기존 입상·초상화와 대본의 표정 5종을 다시 사용한다.
const DESIGN: 'winged-heart' | 'classic' = 'winged-heart';

export function createLaplaceView(view: 'standing' | 'portrait', label: string,
  design: 'winged-heart' | 'classic' = DESIGN) {
  if (design === 'classic') {
    const full = view === 'standing';
    const sprite = createSprite(full ? 'prologue-standing' : 'talk-portrait', label);
    const faces = full ? standing : portraits;
    return {
      el: sprite.el,
      show(face: Face) { sprite.show(faces[face]); },
      destroy() { sprite.el.remove(); },
    };
  }

  const el = h('div', { class: 'sprite', role: 'img', 'aria-label': label });
  // 무대 위쪽의 빈 공간만 잘라 대화창 위에 심장을 맞춘다.
  el.style.left = '0';
  if (view === 'standing') el.style.top = '-36px';
  else el.style.top = 'calc(50% - 134px / 3)';

  let disposed = false;
  let animation: Awaited<ReturnType<typeof createWingedHeart>> | undefined;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function syncMotion() {
    if (motion.matches) animation?.pause();
    else animation?.play();
  }
  void createWingedHeart(view).then(body => {
    if (disposed) { body.destroy(); return; }
    animation = body;
    el.append(body.el);
    motion.addEventListener('change', syncMotion);
    syncMotion();
  }).catch(error => {
    if (!disposed) console.error('라플라스 애니메이션을 불러오지 못했습니다.', error);
  });
  return {
    el,
    show(_face: Face) { /* 대사를 넘겨도 애니메이션은 계속 재생한다. */ },
    destroy() {
      disposed = true;
      motion.removeEventListener('change', syncMotion);
      animation?.destroy();
      el.remove();
    },
  };
}
