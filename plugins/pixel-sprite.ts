// `import s from './x.svg?sprite'` → 1픽셀 사각형으로 그린 1비트 SVG를 비트열로 바꿔 내보낸다.
// 원본 SVG는 칸마다 <rect>가 하나라 수백 KB지만, 비트열은 (가로×세로)/8 바이트다.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Plugin } from 'vite';

const PREFIX = '\0sprite:';

export function parseSprite(svg: string) {
  const size = /<svg[^>]*\swidth="(\d+)"[^>]*\sheight="(\d+)"/.exec(svg);
  if (!size) throw new Error('스프라이트 SVG에 width·height가 없습니다.');
  const width = Number(size[1]), height = Number(size[2]);
  const bytes = new Uint8Array(Math.ceil(width * height / 8));
  const rect = /<rect x="(\d+)" y="(\d+)" width="1" height="1" fill="#([0-9a-fA-F]{6})"/g;
  for (let m; (m = rect.exec(svg));) {
    if (m[3].toUpperCase() === 'FFFFFF') continue;
    const i = Number(m[2]) * width + Number(m[1]);
    bytes[i >> 3] |= 1 << (i & 7);
  }
  return { width, height, bits: Buffer.from(bytes).toString('base64') };
}

export function pixelSprite(): Plugin {
  return {
    name: 'pixel-sprite',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!source.endsWith('.svg?sprite') || !importer) return null;
      return PREFIX + resolve(dirname(importer), source.slice(0, -'?sprite'.length)) + '.sprite';
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return null;
      const file = id.slice(PREFIX.length, -'.sprite'.length);
      this.addWatchFile(file);
      return `export default ${JSON.stringify(parseSprite(readFileSync(file, 'utf8')))};`;
    },
  };
}
