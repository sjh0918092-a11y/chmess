declare module '*.json?encoded' {
  const data: Record<string, string>;
  export default data;
}
