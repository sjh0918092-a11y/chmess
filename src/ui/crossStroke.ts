/** 붓으로 쓴 원본 ×의 두 중심선. */
const PATHS = [
  [[.87, .055], [.73, .25], [.54, .46], [.40, .64], [.32, .80], [.20, .93]],
  [[.10, .12], [.28, .28], [.47, .43], [.63, .59], [.80, .73], [.94, .85]],
];

/** 원본 알파를 바꾸지 않고, 각 점이 어느 순간 붓 끝 뒤에 놓이는지만 계산한다. */
export function crossStrokeOrder(width: number, height: number, turn = 0): Float32Array {
  // 그림의 방향을 먼저 적용하고 화면 기준으로 순서를 다시 정한다.
  // 항상 오른쪽 위→왼쪽 아래, 이어서 왼쪽 위→오른쪽 아래다.
  const paths = PATHS.map(path => {
    const points = path.map(([x, y]) => [turn & 1 ? 1 - x : x, turn & 2 ? 1 - y : y]);
    if (points[0][1] > points[points.length - 1][1]) points.reverse();
    return points;
  }).sort((a, b) => (b[0][0] - b[b.length - 1][0]) - (a[0][0] - a[a.length - 1][0]));
  const lengths = paths.map(path => path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1])));
  const totals = lengths.map(parts => parts.reduce((a, b) => a + b, 0));
  return Float32Array.from({ length: width * height }, (_, i) => {
    const x = (i % width + .5) / width, y = (Math.floor(i / width) + .5) / height;
    const distances: number[] = [], positions: number[] = [];
    paths.forEach((path, stroke) => {
      let passed = 0, best = Infinity, position = 0;
      for (let j = 0; j < path.length - 1; j++) {
        const [ax, ay] = path[j], dx = path[j + 1][0] - ax, dy = path[j + 1][1] - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
        const distance = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
        if (distance < best) { best = distance; position = (passed + t * lengths[stroke][j]) / totals[stroke]; }
        passed += lengths[stroke][j];
      }
      distances.push(best); positions.push(position);
    });
    // 교차점에서는 첫 획의 폭 안쪽도 먼저 드러내야 가운데가 끊기지 않는다.
    const stroke = distances[0] <= distances[1] || distances[0] < .105 ** 2 ? 0 : 1;
    return (stroke + positions[stroke]) / 2;
  });
}

/** 한 획마다 가볍게 속도를 붙이고 끝에서 멎는다. 두 획의 합은 눈 뜨는 시간과 같다. */
export function crossProgress(elapsed: number, duration: number): number {
  const t = Math.min(2, Math.max(0, elapsed / duration * 2)), stroke = Math.min(1, Math.floor(t)), q = t - stroke;
  return (stroke + q * q * (3 - 2 * q)) / 2;
}
