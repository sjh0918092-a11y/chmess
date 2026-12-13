// 화면 전환. 주소의 #이름으로 화면을 고른다: (없음)=메인, #prologue=프롤로그, #contents=목차, #options=설정, #level-<id>=레벨.
import { levelById } from './levels/levels';
import { titleScreen } from './ui/screens/title';
import { contentsScreen } from './ui/screens/contents';
import { optionsScreen } from './ui/screens/options';
import { levelScreen } from './ui/screens/level';
import { prologueScreen } from './ui/screens/prologue';
import { isUnlocked } from './levels/progression';
import { createFullscreenControl } from './ui/fullscreen';
import { titleMusic } from './ui/titleMusic';

export interface Screen {
  el: HTMLElement;
  dispose?(): void;
}

let current: Screen | null = null;
let fullscreen: HTMLElement | null = null;

export function go(hash: string) {
  if (location.hash.slice(1) === hash) route();
  else location.hash = hash;
}

function route() {
  const root = document.getElementById('app')!;
  const hash = location.hash.slice(1);
  let next: Screen;
  if (hash === 'prologue') next = prologueScreen();
  else if (hash === 'contents') next = contentsScreen();
  else if (hash === 'options') next = optionsScreen();
  else if (hash.startsWith('level-')) {
    const lv = levelById(hash.slice(6));
    next = lv && isUnlocked(lv) ? levelScreen(lv) : contentsScreen();
  } else next = titleScreen();
  // 타이틀 음악: 메인에서 틀고, 목차·설정은 나오던 음악만 이어 가며(새로 틀지 않음), 게임 안으로 가면 서서히 끈다.
  if (next.el.classList.contains('title-screen')) titleMusic.play();
  else if (hash !== 'contents' && hash !== 'options') titleMusic.fadeOut();
  current?.dispose?.();
  current = next;
  root.replaceChildren(next.el);
  if (fullscreen) {
    next.el.querySelector('.topbar-nav, .title-tools, .menu-links, .topnav, .prologue-tools')?.append(fullscreen);
  }
  window.scrollTo(0, 0);
}

export function startApp() {
  fullscreen = createFullscreenControl();
  window.addEventListener('hashchange', route);
  route();
}
