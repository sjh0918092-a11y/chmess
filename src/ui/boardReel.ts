// 수순이 통째로 바뀔 때 판도 함께 되감는다. 앞 테이프가 말려 들어가는 동안 수가 거꾸로 걷히고, 새 테이프가 나오는 동안 새 수순이 차례로 놓인다.
/** 앞 테이프가 들어가는 시간과 새 테이프가 나오는 시간(ms) */
export interface ReelTimes { gone: number; coming: number }

const ease = (t: number) => { const e = Math.min(1, Math.max(0, t)); return e * e * (3 - 2 * e); };

/** 시각 t에 몇 수까지 놓인 판을 보일지. 테이프와 같은 빠르기로 움직인다 */
export function reelAt(t: number, from: number, to: number, { gone, coming }: ReelTimes): { next: boolean; moves: number } {
  if (from && t < gone) return { next: false, moves: Math.round(from * (1 - ease(t / gone))) };
  return { next: true, moves: coming > 0 ? Math.round(to * ease((t - gone) / coming)) : to };
}

/**
 * S는 국면. draw는 지난 국면을 누를 수 없는 채로 그린다.
 * show는 판을 그리는 모든 일을 거친다. 되감는 도중에 부르면 움직임을 그만두고 바로 그린다.
 */
export function createBoardReel<S>(draw: (state: S) => void) {
  let request = 0, finish: (() => void) | null = null, held = false;
  /** 지금 판에 놓인 수순 */
  let line: S[] = [];
  const cancel = () => { cancelAnimationFrame(request); request = 0; finish = null; };
  return {
    show(update: () => void) {
      if (held) { finish = update; return; }
      cancel();
      line = [];
      update();
    },
    /** current는 지금 놓인 수순을, 바꾼 뒤에는 새로 놓일 수순을 준다(시작 국면부터). change가 그리려던 판은 다 놓인 뒤에 그린다 */
    swap(current: () => S[], change: () => ReelTimes | null, same: (a: S, b: S) => boolean) {
      const old = request && line.length ? line : current(), pending = finish;
      cancel();
      held = true;
      let times: ReelTimes | null;
      try { times = change(); } finally { held = false; }
      const update = (finish as (() => void) | null) ?? pending, next = current();
      finish = null; line = [];
      if (!update) return;
      if (!times || (old.length === next.length && old.every((s, i) => same(s, next[i])))) { update(); return; }
      const started = performance.now(), spans = times;
      let shown = `false ${old.length - 1}`;
      line = old;
      const step = () => {
        const at = reelAt(performance.now() - started, old.length - 1, next.length - 1, spans);
        if (at.next && at.moves === next.length - 1) { cancel(); line = []; update(); return; }
        const now = `${at.next} ${at.moves}`;
        if (now !== shown) { shown = now; line = (at.next ? next : old).slice(0, at.moves + 1); draw(line[at.moves]); }
        request = requestAnimationFrame(step);
      };
      // 누를 수 있던 판을 바로 잠근다
      draw(old[old.length - 1]);
      request = requestAnimationFrame(step);
    },
    dispose: cancel,
  };
}
