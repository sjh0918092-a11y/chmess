import sheetUrl from '../assets/skull-parts/skull.png';
import { skullLayout, type SkullPose } from './skullPartsLayout';

/** 시트를 한 번 불러와 게임 색으로 바꾼다. draw()는 아무 캔버스에나 여러 번 그릴 수 있다. */
export async function loadSkull(boneColor: '--bg' | '--light' = '--bg') {
  const image = new Image();
  image.src = sheetUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const sheet = canvas.getContext('2d')!;
  const style = getComputedStyle(document.documentElement);
  // 흰색은 선택한 불투명한 뼈 색으로, 검은색은 잉크로 바꾼다. 투명한 칸은 그대로 둔다.
  const color = (name: string, fallback: string) => {
    sheet.fillStyle = style.getPropertyValue(name).trim() || fallback;
    sheet.fillRect(0, 0, 1, 1);
    const rgb = sheet.getImageData(0, 0, 1, 1).data.slice(0, 3);
    sheet.clearRect(0, 0, 1, 1);
    return rgb;
  };
  const ink = color('--ink', '#11190e'), bg = color(boneColor, boneColor === '--light' ? '#d8e6ad' : '#87a451');
  sheet.drawImage(image, 0, 0);
  const pixels = sheet.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (pixels.data[i + 3]) pixels.data.set(pixels.data[i] < 128 ? ink : bg, i);
  }
  sheet.putImageData(pixels, 0, 0);

  return {
    /** (x, y)는 200×200 원본 캔버스의 왼쪽 위 자리. scale은 정수여야 디더링이 깨지지 않는다. */
    draw(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, pose?: SkullPose) {
      ctx.imageSmoothingEnabled = false;
      for (const p of skullLayout(pose)) {
        ctx.drawImage(canvas, p.sx, p.sy, p.w, p.h, x + p.x * scale, y + p.y * scale, p.w * scale, p.h * scale);
      }
    },
  };
}
