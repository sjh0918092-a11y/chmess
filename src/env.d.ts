declare const __APP_VERSION__: string;

declare module '*.json?encoded' {
  const data: Record<string, string>;
  export default data;
}
