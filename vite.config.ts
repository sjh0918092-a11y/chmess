import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { encodedJson } from './plugins/encoded-json';

// 빌드 결과는 HTML 파일 하나 (dist/index.html). itch에 그대로 올릴 수 있다.
export default defineConfig({
  plugins: [encodedJson(), viteSingleFile()],
  build: { target: 'es2020' },
});
