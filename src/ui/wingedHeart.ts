import gearUrl from '../assets/winged-heart/gear.png';
import heartUrl from '../assets/winged-heart/heart.png';
import wingUrl from '../assets/winged-heart/wing.png';
import eyeUrl from '../assets/winged-heart/eye.png';
import { TICK_MS, wingedHeartFrame } from './wingedHeartFrames';

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

// 흰색은 불투명한 바탕색으로, 검은색은 잉크로 바꾼다. 투명한 칸은 그대로 둔다.
async function sheet(url: string, count: number, ink: string, bg: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const w = image.naturalWidth / count, h = image.naturalHeight;
  const ctx = surface(image.naturalWidth, h);
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, image.naturalWidth, h);
  const palette = surface(2, 1);
  palette.fillStyle = ink;
  palette.fillRect(0, 0, 1, 1);
  palette.fillStyle = bg;
  palette.fillRect(1, 0, 1, 1);
  const rgb = palette.getImageData(0, 0, 2, 1).data;
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const offset = data[i] < 128 ? 0 : 4;
    data.set(rgb.subarray(offset, offset + 3), i);
  }
  ctx.putImageData(pixels, 0, 0);
  return (dst: CanvasRenderingContext2D, frame: number, x: number, y: number, scale: number) =>
    dst.drawImage(ctx.canvas, w * frame, 0, w, h, x, y, w * scale, h * scale);
}

/** 640×360 가상 무대용. 첫 프레임에서 대기하며 play()로 시작한다. */
export async function createWingedHeart() {
  const style = getComputedStyle(document.documentElement);
  const ink = style.getPropertyValue('--ink').trim() || '#11190e';
  const bg = style.getPropertyValue('--bg').trim() || '#87a451';
  const [gear, heart, wing, eye] = await Promise.all([
    sheet(gearUrl, 3, ink, bg), sheet(heartUrl, 4, ink, bg),
    sheet(wingUrl, 3, ink, bg), sheet(eyeUrl, 13, ink, bg),
  ]);
  // 심장 주위 4px 여백을 미리 구워 기어와 분리한다.
  const hearts = Array.from({ length: 4 }, (_, frame) => {
    const layer = surface(508, 508);
    for (let y = 0; y <= 8; y += 2) {
      for (let x = 0; x <= 8; x += 2) heart(layer, frame, x, y, 2);
    }
    layer.globalCompositeOperation = 'source-in';
    layer.fillStyle = bg;
    layer.fillRect(0, 0, 508, 508);
    layer.globalCompositeOperation = 'source-over';
    heart(layer, frame, 4, 4, 2);
    return layer.canvas;
  });
  const ctx = surface(1280, 720);
  const el = ctx.canvas;
  el.className = 'sprite';
  el.style.width = '640px';
  el.style.height = '360px';
  el.style.left = el.style.top = '0';
  el.style.imageRendering = 'pixelated';
  el.style.pointerEvents = 'none';
  const positions = [[-68, -26], [76, 2], [10, 96]];
  function draw(ms: number) {
    const f = wingedHeartFrame(ms);
    const y = 360 + 2 * f.y;
    ctx.clearRect(0, 0, el.width, el.height);
    gear(ctx, f.gear, 340, 60, 3);
    ctx.drawImage(hearts[f.heart], 380, y - 258);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.save();
      ctx.translate(640 + sx * 182, y - sy * 104);
      ctx.scale(sx, sy);
      wing(ctx, f.wing, -72, -160, 2);
      ctx.restore();
    }
    positions.forEach(([dx, dy], i) => eye(ctx, f.eyes[i], 602 + dx, y - 36 + dy, 2));
  }

  let timer: number | undefined;
  let elapsed = 0, start = 0;
  function play() {
    if (timer !== undefined || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    start = performance.now() - elapsed;
    timer = window.setInterval(() => draw(performance.now() - start), TICK_MS);
  }
  function pause() {
    if (timer === undefined) return;
    window.clearInterval(timer);
    timer = undefined;
    elapsed = performance.now() - start;
  }
  function seek(ms: number) {
    elapsed = Math.max(0, ms);
    start = performance.now() - elapsed;
    draw(elapsed);
  }
  draw(0);
  return { el, play, pause, seek, destroy() { pause(); el.remove(); } };
}
