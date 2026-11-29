// `import x from './file.json?encoded'` → 문자열 값을 인코딩한 객체를 내보낸다.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { encode } from '../src/content/codec';

const PREFIX = '\0encoded:';

export function encodedJson(): Plugin {
  return {
    name: 'encoded-json',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!source.endsWith('?encoded') || !importer) return null;
      // vite의 JSON 처리기가 가로채지 않도록 .json으로 끝나지 않는 가상 ID를 쓴다
      return PREFIX + resolve(dirname(importer), source.slice(0, -'?encoded'.length)) + '.encoded';
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return null;
      const file = id.slice(PREFIX.length, -'.encoded'.length);
      this.addWatchFile(file);
      const data = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
      const out = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)]));
      return `export default ${JSON.stringify(out)};`;
    },
  };
}
