import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { encodedJson } from './plugins/encoded-json';
import { pixelSprite } from './plugins/pixel-sprite';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// 빌드 결과는 HTML 파일 하나 (dist/index.html). itch에 그대로 올릴 수 있다.
export default defineConfig({
  plugins: [encodedJson(), pixelSprite(), viteSingleFile()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: 'es2020' },
});
