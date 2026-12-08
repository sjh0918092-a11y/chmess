declare const __APP_VERSION__: string;

declare module '*.json?encoded' {
  const data: Record<string, string>;
  export default data;
}

declare module '*.svg?sprite' {
  /** 1비트 픽셀 스프라이트. bits는 행 우선, 칸 i가 바이트 i>>3의 비트 i&7인 base64 비트열. */
  const sprite: { width: number; height: number; bits: string };
  export default sprite;
}
