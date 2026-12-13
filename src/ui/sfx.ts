// 효과음. place: 돌을 놓거나 판 위의 무언가를 옮길 때(내 수·라플라스의 수 모두). 어느 계열에서 낼지는 level.ts가 정한다.
// key: 열쇠와 구멍에서 열쇠가 구멍(종점)에 들어갈 때. 그 수에서는 place 대신 낸다.
import placeUrl from '../assets/sfx/place.mp3';
import keyUrl from '../assets/sfx/key.mp3';
import { audioContext, loadBuffer, wakeAudio } from './audio';

const SOUNDS = { place: placeUrl, key: keyUrl } as const;
type Sound = keyof typeof SOUNDS;

export const sfx = {
  /** 레벨 화면에 들어올 때 미리 디코딩해 첫 수부터 늦지 않게 한다. */
  preload() {
    const ctx = audioContext();
    if (ctx) for (const url of Object.values(SOUNDS)) void loadBuffer(ctx, url);
  },
  play(name: Sound) {
    const ctx = audioContext();
    if (!ctx) return;
    wakeAudio(ctx);
    void loadBuffer(ctx, SOUNDS[name]).then((buf) => {
      if (!buf) return;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      s.connect(ctx.destination);
      s.start();
    });
  },
};
