// 해설 텍스트 인코딩/디코딩. 빌드 결과물에서 해설을 바로 읽을 수 없게 하는 정도의 가림막이다.
const KEY = 'chmess';

function xor(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ KEY.charCodeAt(i % KEY.length);
  return out;
}

export function encode(text: string): string {
  const b = xor(new TextEncoder().encode(text));
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
}

export function decode(data: string): string {
  const s = atob(data);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new TextDecoder().decode(xor(b));
}
