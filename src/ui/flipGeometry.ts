import type { Point } from './machine/shapes';

/** 보는 눈까지의 거리. 철판 높이의 몇 배인지 */
export const DISTANCE = 3.2;

/** 탭 값(0=연구, 1=연습 대국)에서 보이는 면이 기운 각도(도). */
export const flipAngle = (tab: number) => 180 * tab - (tab < .5 ? 0 : 180);

/** 기운 철판이 화면에서 가리는 볼록 다각형. 가운데에서 잰 좌표이고 아래가 +다. */
export function outline(angle: number, wide: number, high: number, thick: number): Point[] {
  const a = angle * Math.PI / 180, away = high * DISTANCE, half = thick / 2;
  const corners = [-1, 1].flatMap((end) => [half, -half].flatMap((z) => {
    const y = end * high / 2, near = away / (away + half - y * Math.sin(a) - z * Math.cos(a));
    return [-1, 1].map((x): Point => [x * wide / 2 * near, (y * Math.cos(a) - z * Math.sin(a)) * near]);
  }));
  corners.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const chain = (points: Point[]) => points.reduce<Point[]>((made, p) => {
    for (let n = made.length; n > 1 && (made[n - 1][0] - made[n - 2][0]) * (p[1] - made[n - 2][1]) <= (made[n - 1][1] - made[n - 2][1]) * (p[0] - made[n - 2][0]); n--) made.pop();
    return [...made, p];
  }, []).slice(0, -1);
  return [...chain(corners), ...chain([...corners].reverse())];
}
