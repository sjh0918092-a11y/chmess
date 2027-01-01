/** 때리는 순간의 뾰족한 곳만 ceiling까지 누른다. 나머지는 그대로 둔다.
 *  좌우를 같은 양으로 줄이고, 줄이는 양을 앞뒤 reach초에 걸쳐 부드럽게 이어 파형이 찌그러지지 않게 한다. */
export function softenPeaks(channels: Float32Array[], rate: number, ceiling: number, reach = .002): void {
  const length = channels[0].length, half = Math.round(reach * rate), need = new Float32Array(length).fill(1);
  for (let i = 0; i < length; i++) {
    let top = 0;
    for (const data of channels) top = Math.max(top, Math.abs(data[i]));
    if (top <= ceiling) continue;
    // 앞뒤 half까지 미리 줄여 두면, 아래에서 같은 폭으로 평균을 내도 이 자리는 ceiling을 넘지 않는다
    const gain = ceiling / top;
    for (let j = Math.max(0, i - half); j <= Math.min(length - 1, i + half); j++) need[j] = Math.min(need[j], gain);
  }
  const at = (i: number) => need[Math.min(length - 1, Math.max(0, i))];
  let sum = 0;
  for (let j = -half; j <= half; j++) sum += at(j);
  for (let i = 0; i < length; i++) {
    const gain = Math.min(1, sum / (half * 2 + 1));
    for (const data of channels) data[i] *= gain;
    sum += at(i + half + 1) - at(i - half);
  }
}
