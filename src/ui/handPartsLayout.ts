import sheet from '../assets/hand-parts/hand.json';

/** 한 손의 손가락 수. 육손이 두 개라 모두 열둘이다. */
export const FINGERS_PER_HAND = 6;
export const FINGER_COUNT = FINGERS_PER_HAND * 2;

/** 원본 256×253에서 실제 손이 차지하는 칸만 쓴다. */
const HAND_LEFT = 31, HAND_TOP = 10, HAND_WIDTH = 192, HAND_HEIGHT = 243;
/** 마주 보는 두 엄지가 함께 잘려 나가도 겹치지 않는 간격 */
const GAP = 30;
/** 손가락을 빼는 방향으로 움직일 자리(원본 픽셀). 손끝 쪽 자리가 잘리지 않게 위와 양옆에 둔다. */
export const PULL = 14;
/** 손 아래 도판 글(Fig. 1.)이 놓이는 높이 */
const CAPTION = 20;
export const HANDS_WIDTH = HAND_WIDTH * 2 + GAP + PULL * 2;
export const HANDS_HEIGHT = HAND_HEIGHT + PULL + CAPTION;

/** 손가락마다 손목에서 손끝을 향하는 방향. 왼쪽 손 기준이다. */
const DIRECTIONS = [[-.79, -.61], [-.65, -.76], [-.19, -.98], [.12, -.99], [.52, -.85], [.92, -.4]];

interface Part { sx: number; sy: number; w: number; h: number; x: number; y: number }
export interface HandPiece extends Part { flip: boolean }

/** flip이면 x는 뒤집힌 조각의 왼쪽 끝이다. */
function place(name: string, flip: boolean): HandPiece {
  const part = (sheet as Record<string, Part>)[name];
  const x = part.x - HAND_LEFT;
  return {
    ...part, flip, y: part.y - HAND_TOP + PULL,
    x: PULL + (flip ? HAND_WIDTH + GAP + HAND_WIDTH - x - part.w : x),
  };
}

/** 화면 왼쪽부터 0~11. 오른쪽 손은 왼쪽 손을 뒤집은 것이라 엄지부터 센다. */
function finger(index: number) {
  const flip = index >= FINGERS_PER_HAND;
  return { flip, n: flip ? FINGER_COUNT - 1 - index : index };
}

export const fingerPiece = (index: number) => { const { n, flip } = finger(index); return place(`finger_${n + 1}`, flip); };

export function fingerDirection(index: number): [number, number] {
  const { n, flip } = finger(index);
  const [x, y] = DIRECTIONS[n];
  return [flip ? -x : x, y];
}

/** 손가락을 자를 순서를 섞는다. 한 화면에서 한 번만 정해 두면 되돌려도 같은 손가락이 남는다. */
export function shuffledFingers(random: () => number = Math.random): number[] {
  const order = Array.from({ length: FINGER_COUNT }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** order 순서로 자를 때, count개가 남은 국면에서 다음에 잘릴 take개의 자리. take를 빼면 남은 손가락 전부. */
export function nextFingers(order: readonly number[], count: number, take = count): number[] {
  const first = order.length - count;
  return order.slice(first, first + Math.min(take, count));
}

/** 손바닥 두 개와, 자리마다 손가락 또는 단면. present에 없는 손가락은 단면을 그린다. */
export function handsLayout(present: (index: number) => boolean): HandPiece[] {
  return [
    place('palm', false), place('palm', true),
    ...Array.from({ length: FINGER_COUNT }, (_, i) => {
      if (present(i)) return fingerPiece(i);
      const { n, flip } = finger(i);
      return place(`cut_${n + 1}`, flip);
    }),
  ];
}
