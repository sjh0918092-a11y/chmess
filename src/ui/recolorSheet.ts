type Color = '--bg' | '--light' | '--ink' | `#${string}`;

/** 흑백 시트를 게임 색으로 바꾼 캔버스. 검은색은 잉크(또는 고른 색), 흰색은 고른 색으로 칠하고 투명한 칸은 그대로 둔다. */
export async function recolorSheet(url: string, paper: Color, dark: Color = '--ink'): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const sheet = canvas.getContext('2d')!;
  const style = getComputedStyle(document.documentElement);
  const color = (name: string, fallback: string) => {
    sheet.fillStyle = name.startsWith('#') ? name : style.getPropertyValue(name).trim() || fallback;
    sheet.fillRect(0, 0, 1, 1);
    const rgb = sheet.getImageData(0, 0, 1, 1).data.slice(0, 3);
    sheet.clearRect(0, 0, 1, 1);
    return rgb;
  };
  const fallback: Record<string, string> = { '--ink': '#11190e', '--bg': '#87a451', '--light': '#d8e6ad' };
  const ink = color(dark, fallback[dark]), light = color(paper, fallback[paper]);
  sheet.drawImage(image, 0, 0);
  const pixels = sheet.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (pixels.data[i + 3]) pixels.data.set(pixels.data[i] < 128 ? ink : light, i);
  }
  sheet.putImageData(pixels, 0, 0);
  return canvas;
}
