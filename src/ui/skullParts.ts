import sheetUrl from '../assets/skull-parts/skull.png';
import { recolorSheet } from './recolorSheet';
import { skullLayout, type SkullPose } from './skullPartsLayout';

/** 시트를 한 번 불러와 게임 색으로 바꾼다. draw()는 아무 캔버스에나 여러 번 그릴 수 있다. */
export async function loadSkull(boneColor: '--bg' | '--light' = '--bg') {
  // 흰색은 선택한 불투명한 뼈 색으로 바꾼다.
  const canvas = await recolorSheet(sheetUrl, boneColor);

  // 이마다 사방으로 1픽셀 넓힌 실루엣. 이를 그리기 전에 이 모양만큼 지우면 바탕색 테두리가 된다.
  const outlines = new Map(skullLayout().filter(p => p.name.startsWith('tooth_')).map(p => {
    const mask = document.createElement('canvas');
    mask.width = p.w + 2; mask.height = p.h + 2;
    const ctx = mask.getContext('2d')!;
    for (let dy = 0; dy <= 2; dy++) for (let dx = 0; dx <= 2; dx++) {
      ctx.drawImage(canvas, p.sx, p.sy, p.w, p.h, dx, dy, p.w, p.h);
    }
    return [p.name, mask] as const;
  }));

  return {
    /** (x, y)는 200×200 원본 캔버스의 왼쪽 위 자리. scale은 정수여야 디더링이 깨지지 않는다. */
    draw(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, pose?: SkullPose) {
      ctx.imageSmoothingEnabled = false;
      for (const p of skullLayout(pose)) {
        const outline = pose?.outlineTeeth && outlines.get(p.name);
        if (outline) {
          ctx.globalCompositeOperation = 'destination-out';
          ctx.drawImage(outline, x + (p.x - 1) * scale, y + (p.y - 1) * scale, outline.width * scale, outline.height * scale);
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.drawImage(canvas, p.sx, p.sy, p.w, p.h, x + p.x * scale, y + p.y * scale, p.w * scale, p.h * scale);
      }
    },
  };
}
