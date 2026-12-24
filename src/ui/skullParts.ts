import sheetUrl from '../assets/skull-parts/skull.png';
import { recolorSheet } from './recolorSheet';
import { skullLayout, type SkullPose } from './skullPartsLayout';

/** 시트를 한 번 불러와 게임 색으로 바꾼다. draw()는 아무 캔버스에나 여러 번 그릴 수 있다. */
export async function loadSkull(boneColor: '--bg' | '--light' = '--bg') {
  // 흰색은 선택한 불투명한 뼈 색으로 바꾼다.
  const canvas = await recolorSheet(sheetUrl, boneColor);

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
