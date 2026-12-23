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

// 흰색은 넘겨받은 색(톱니는 바탕색, 나머지는 밝은색)으로, 검은색은 잉크로 바꾼다. 투명한 칸은 그대로 둔다.
async function sheet(url: string, count: number, ink: string, paper: string) {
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
  palette.fillStyle = paper;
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
export async function createWingedHeart(view: 'standing' | 'portrait' = 'standing') {
  const style = getComputedStyle(document.documentElement);
  const ink = style.getPropertyValue('--ink').trim() || '#11190e';
  const bg = style.getPropertyValue('--bg').trim() || '#87a451';
  // 심장·날개·눈은 발치의 해골과 같은 밝은색. 톱니는 뒤로 물러나게 바탕색을 쓴다.
  const light = style.getPropertyValue('--light').trim() || '#d8e6ad';
  const [gear, heart, wing, eye] = await Promise.all([
    sheet(gearUrl, 3, ink, bg), sheet(heartUrl, 4, ink, light),
    sheet(wingUrl, 3, ink, light), sheet(eyeUrl, 13, ink, light),
  ]);
  const positions = [[-68, -26], [76, 2], [10, 96]];
  const ctx = view === 'portrait' ? surface(268, 268) : surface(1280, 720);
  const el = ctx.canvas;
  el.className = 'sprite';
  el.style.width = view === 'portrait' ? 'calc(268px / 3)' : '640px';
  el.style.height = view === 'portrait' ? 'calc(268px / 3)' : '360px';
  el.style.left = el.style.top = '0';
  el.style.imageRendering = 'pixelated';
  el.style.pointerEvents = 'none';

  // 심장 주위 4px 여백을 미리 구워 기어와 분리한다.
  const hearts = view === 'portrait' ? [] : Array.from({ length: 4 }, (_, frame) => {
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
  function draw(ms: number) {
    const f = wingedHeartFrame(ms);
    const y = 360 + 2 * f.y;
    ctx.clearRect(0, 0, el.width, el.height);
    if (view === 'portrait') {
      // 얼굴 칸에서는 심장과 눈을 원본 1배로 그린다. 1080p에서 물리 1픽셀.
      heart(ctx, f.heart, 9, 9 + f.y, 1);
      positions.forEach(([dx, dy], i) => eye(ctx, f.eyes[i], 118 + dx / 2, 118 + f.y + dy / 2, 1));
      return;
    }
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
