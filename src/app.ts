// 화면 전환. 주소의 #이름으로 화면을 고른다: (없음)=메인, #prologue=프롤로그, #contents=목차, #options=설정, #ending=엔딩, #level-<id>=레벨, #run=런의 지금 층, #run-<세트>-<판>·#run-gate=그 층의 판.
import { levelById } from './levels/levels';
import { titleScreen } from './ui/screens/title';
import { contentsScreen, warmContentsScreen } from './ui/screens/contents';
import { optionsScreen } from './ui/screens/options';
import { levelScreen } from './ui/screens/level';
import { prologueScreen } from './ui/screens/prologue';
import { isUnlocked } from './levels/progression';
import { floorScreen } from './ui/screens/floor';
import { parsePlace, ratedPlace, runLevel } from './run/session';
import type { RatedPlace } from './store/playRatings';
import { installRateTool } from './ui/rateTool';
import { ENDING_READY, endingSeen } from './levels/ending';
import { endingScreen } from './ui/screens/ending';
import { createFullscreenControl } from './ui/fullscreen';
import { music } from './ui/music';
import { sfx } from './ui/sfx';
import { setDepth } from './ui/tint';
import { run } from './run/run';

export interface Screen {
  el: HTMLElement;
  /** 앞 화면을 치운 뒤에 부른다 */
  start?(): void;
  dispose?(): void;
}

let current: Screen | null = null;
let fullscreen: HTMLElement | null = null;
/** 개발용: 런의 판에서 Q로 난이도를 매긴다. 다 맞추고 내놓을 때 false로 바꾼다 */
const RATE_TOOL = true;
/** 지금 화면에 있는 런의 판. 관문을 이기면 런은 벌써 아래층이라, 판에 들어올 때 적어 둔다 */
let playing: RatedPlace | null = null;

export function go(hash: string) {
  if (location.hash.slice(1) === hash) route();
  else location.hash = hash;
}

function route() {
  const root = document.getElementById('app')!;
  const hash = location.hash.slice(1);
  let next: Screen;
  playing = null;
  // 런의 색은 깊이를 따른다. 런에서 연 설정은 그 색을 그대로 둔다
  if (hash === 'run' || hash.startsWith('run-')) setDepth(run.depth());
  else if (hash !== 'options') setDepth(0);
  if (hash === 'prologue') next = prologueScreen();
  else if (hash === 'contents') next = contentsScreen();
  else if (hash === 'options') next = optionsScreen();
  else if (import.meta.env.DEV && hash === 'ending') next = endingScreen();
  else if (ENDING_READY && hash === 'ending' && endingSeen()) next = endingScreen();
  else if (hash.startsWith('level-')) {
    const lv = levelById(hash.slice(6));
    next = lv && isUnlocked(lv) ? levelScreen(lv) : contentsScreen();
  } else if (hash === 'run' || hash.startsWith('run-')) {
    const at = parsePlace(hash), found = at && runLevel(at);
    if (found) playing = ratedPlace(at);
    next = found ? levelScreen(found.level, found.session) : floorScreen();
  } else next = titleScreen();
  // 음악: 메인은 메인 음악, 레벨·프롤로그는 게임 음악. 목차·설정은 나오던 음악을 그대로 이어 간다. 엔딩은 드론만 남는다.
  if (next.el.classList.contains('title-screen')) music.toTitle();
  else if (hash !== 'contents' && hash !== 'options' && hash !== 'ending') music.toGame();
  current?.dispose?.();
  next.start?.();
  current = next;
  root.replaceChildren(next.el);
  if (fullscreen) {
    (next.el.querySelector('.topbar-nav') ?? next.el.querySelector('.title-tools, .menu-links, .topnav, .prologue-tools'))?.append(fullscreen);
  }
  window.scrollTo(0, 0);
}

export function startApp() {
  fullscreen = createFullscreenControl();
  music.start();
  sfx.installButtonClicks();
  if (RATE_TOOL) installRateTool(() => playing);
  window.addEventListener('hashchange', route);
  route();
  window.setTimeout(warmContentsScreen, 1500);
}
