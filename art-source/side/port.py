"""유물 칸의 쇠 상자를 USB 포트 사진에서 딴다.

    python3 port.py 포트.jpg ../../src/assets/side/port.webp

게임의 녹슨 쇠와 톤을 맞추려고 가공했다(사용자가 허락했다). 조금 기운 것을 반듯하게 펴고, 고른 밝기는 빼고
얼룩·흠집·이음새·모서리에 찍힌 빛만 키운다. 0.5가 고른 면이다. 좌우는 사진 그대로다.
"""
import sys
import numpy as np
from PIL import Image, ImageOps
W, H = 362, 272
# 네 귀(왼쪽 위, 왼쪽 아래, 오른쪽 아래, 오른쪽 위)는 세 배로 키워 본 사진(806, 372부터)에서 잰 자리다
corners = [(86, 116), (103, 905), (1166, 892), (1164, 91)]
img = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('L')
g = np.asarray(img.transform((W, H), Image.QUAD, [v for x, y in corners for v in (x/3 + 806, y/3 + 372)], Image.BICUBIC), float) / 255
def soft(v, r):
    k = np.exp(-.5 * (np.arange(-3*r, 3*r + 1) / r)**2); k /= k.sum(); n = len(k) // 2
    for axis in (0, 1): v = np.apply_along_axis(lambda line: np.convolve(np.pad(line, n, 'edge'), k, 'valid'), axis, v)
    return v
out = np.clip(.5 + 3.2 * (soft(g, 1) - soft(g, 22)), 0, 1)
Image.fromarray((out * 255).astype(np.uint8)).save(sys.argv[2], lossless=True)
