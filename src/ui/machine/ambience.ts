import { machineRoom } from './room';
import { audioContext, loadBuffer } from '../audio';
import a from '../../assets/sfx/machine/turn-1.wav';
import b from '../../assets/sfx/machine/turn-2.wav';
import c from '../../assets/sfx/machine/turn-3.wav';
import d from '../../assets/sfx/machine/turn-4.wav';
import e from '../../assets/sfx/machine/turn-5.wav';
import f from '../../assets/sfx/machine/turn-6.wav';

const clips = [a, b, c, d, e, f];
let last = -1;

// 화면을 떠나거나 잠에서 깨면 대기 중인 디코딩도 무효화한다.
export function machineAmbience() {
  const width = matchMedia('(min-width: 1000px)');
  let timer: number | undefined;
  let room: ReturnType<typeof machineRoom> | undefined;
  let awake = false;
  let generation = 0;

  function schedule() {
    timer = window.setTimeout(play, 18000 + Math.random() * 27000);
  }

  async function play() {
    const ctx = audioContext();
    if (!ctx || ctx.state !== 'running') return schedule();
    const token = generation;
    const pick = Math.floor(Math.random() * (clips.length - (last < 0 ? 0 : 1)));
    const index = last >= 0 && pick >= last ? pick + 1 : pick;
    const buffer = await loadBuffer(ctx, clips[index]);
    if (token !== generation) return;
    schedule();
    if (!buffer || ctx.state !== 'running') return;
    last = index;
    room ??= machineRoom(ctx);
    room.play(buffer, index);
  }

  function sync() {
    generation++;
    window.clearTimeout(timer);
    room?.fadeOut();
    room = undefined;
    if (!awake && !document.hidden && width.matches) schedule();
  }

  document.addEventListener('visibilitychange', sync);
  width.addEventListener('change', sync);
  sync();
  return {
    setAwake(value: boolean) { awake = value; sync(); },
    dispose() {
      document.removeEventListener('visibilitychange', sync);
      width.removeEventListener('change', sync);
      awake = true;
      sync();
    },
  };
}
