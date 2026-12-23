import gearUrl from '../assets/winged-heart/gear.png';
import haloUrl from '../assets/winged-heart/halo.png';
import heartUrl from '../assets/winged-heart/heart.png';
import wingUrl from '../assets/winged-heart/wing.png';
import eyeUrl from '../assets/winged-heart/eye.png';
import { TICK_MS, wingedHeartFrame } from './wingedHeartFrames';

/** 1280×720 무대에서 몸의 중심 높이. 고리까지 합친 전체가 가운데 오도록 조금 내린다. */
const BODY_Y = 420;
/** 머리 위 고리(200×80, 2배) 왼쪽 위의 가로 위치와, 몸 중심에서 위로 떨어진 거리 */
const HALO_X = 440;
const HALO_RISE = 400;
/** 등 뒤 톱니(256×256) 배율. 톱니 지름 240의 3배가 무대 높이 720과 같다. */
const GEAR_SCALE = 3;

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

// 흰색은 넘겨받은 색(등 뒤 톱니는 바탕색, 나머지는 밝은색)으로, 검은색은 잉크로 바꾼다. 투명한 칸은 그대로 둔다.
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
  // 몸과 고리는 발치의 해골과 같은 밝은색. 등 뒤 톱니는 뒤로 물러나게 바탕색을 쓴다.
  const light = style.getPropertyValue('--light').trim() || '#d8e6ad';
  const [gear, halo, heart, wing, eye] = await Promise.all([
    sheet(gearUrl, 3, ink, bg), sheet(haloUrl, 6, ink, light), sheet(heartUrl, 4, ink, light),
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

  // 앞에 놓이는 그림 둘레에 바탕색 4px 여백을 미리 구워 등 뒤 톱니와 분리한다.
  type Draw = Awaited<ReturnType<typeof sheet>>;
  const outlined = (source: Draw, count: number, w: number, h: number) =>
    view === 'portrait' ? [] : Array.from({ length: count }, (_, frame) => {
      const layer = surface(w * 2 + 8, h * 2 + 8);
      for (let y = 0; y <= 8; y += 2) {
        for (let x = 0; x <= 8; x += 2) source(layer, frame, x, y, 2);
      }
      layer.globalCompositeOperation = 'source-in';
      layer.fillStyle = bg;
      layer.fillRect(0, 0, w * 2 + 8, h * 2 + 8);
      layer.globalCompositeOperation = 'source-over';
      source(layer, frame, 4, 4, 2);
      return layer.canvas;
    });
  const hearts = outlined(heart, 4, 250, 250);
  const halos = outlined(halo, 6, 200, 80);
  const wings = outlined(wing, 3, 240, 135);
  function draw(ms: number) {
    const f = wingedHeartFrame(ms);
    const y = BODY_Y + 2 * f.y;
    ctx.clearRect(0, 0, el.width, el.height);
    if (view === 'portrait') {
      // 얼굴 칸에서는 심장과 눈을 원본 1배로 그린다. 1080p에서 물리 1픽셀.
      heart(ctx, f.heart, 9, 9 + f.y, 1);
      positions.forEach(([dx, dy], i) => eye(ctx, f.eyes[i], 118 + dx / 2, 118 + f.y + dy / 2, 1));
      return;
    }
    // 등 뒤 톱니는 제자리에서 돌고, 머리 위 고리는 몸과 함께 떠다니며 돈다.
    gear(ctx, f.gear, 640 - 128 * GEAR_SCALE, 360 - 128 * GEAR_SCALE, GEAR_SCALE);
    ctx.drawImage(halos[f.halo], HALO_X - 4, y - HALO_RISE - 4);
    ctx.drawImage(hearts[f.heart], 380, y - 258);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      ctx.save();
      ctx.translate(640 + sx * 182, y - sy * 104);
      ctx.scale(sx, sy);
      ctx.drawImage(wings[f.wing], -76, -164);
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
