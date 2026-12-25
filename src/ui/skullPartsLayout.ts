import sheet from '../assets/skull-parts/skull.json';

export interface Offset { x?: number; y?: number }
export interface SkullPose {
  /** 아래턱 뼈·아랫니·아래 잇몸 덮개를 함께 옮긴다. */
  jaw?: Offset;
  /** 조각 하나만 더 옮긴다. 이름은 skull.json의 frames 키. */
  parts?: Record<string, Offset>;
  /** 그리지 않을 조각 이름. */
  hidden?: string[];
  /** 이마다 둘레 1픽셀을 비워 뼈·옆 이와 떨어져 보이게 한다. */
  outlineTeeth?: boolean;
}

/** 조각 좌표의 기준이 되는 원본 캔버스 크기. */
export const SKULL_SIZE = 200;

/** 뒤에서 앞으로 그리는 순서. 그룹 이름은 그림이 없으므로 뺀다. */
export const SKULL_PARTS = sheet.meta.layers.map(layer => layer.name).filter(name => name in sheet.frames);

/** 아래턱에 딸린 조각. hidden에 넘기면 아래턱 없는 해골이 된다. */
export const JAW_PARTS = SKULL_PARTS.filter(name =>
  name === 'Layer 1' || name === 'Lower gum cover' || name.startsWith('tooth_lower_'));
const JAW = new Set(JAW_PARTS);

/** 그릴 조각을 순서대로 돌려준다. sx·sy·w·h는 시트에서 자를 칸, x·y는 200×200 캔버스에서 놓을 자리. */
export function skullLayout(pose: SkullPose = {}) {
  const frames = sheet.frames as Record<string, typeof sheet.frames.Layer>;
  return SKULL_PARTS.filter(name => !pose.hidden?.includes(name)).map(name => {
    const { frame, spriteSourceSize: at } = frames[name];
    const jaw = JAW.has(name) ? pose.jaw : undefined;
    const own = pose.parts?.[name];
    return {
      name, sx: frame.x, sy: frame.y, w: frame.w, h: frame.h,
      x: at.x + (jaw?.x ?? 0) + (own?.x ?? 0),
      y: at.y + (jaw?.y ?? 0) + (own?.y ?? 0),
    };
  });
}
