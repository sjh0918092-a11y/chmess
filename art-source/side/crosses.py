"""종이를 박는 십자 나사를 사진에서 딴다. 게임의 점 하나가 그림의 픽셀 하나다.

    python3 crosses.py 나사1.jpg 나사2.jpg 나사3.jpg ../../src/assets/side/crosses.webp

사진의 빛이 오른쪽 위에서 오므로 뒤집거나 돌리지 않고, 각도와 밝기를 사진 그대로 쓴다.
큰 것 둘(지름 15: 규칙 종이의 오른쪽, 왼쪽)과 작은 것 둘(13: 이름표의 왼쪽, 오른쪽)을 15x15 칸에 차례로 담는다.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageOps

HEADS = [(1059, 648, 45), (1044, 659, 41), (944, 685, 47)]  # 사진마다 머리의 가운데와 반지름
CELL, UP = 15, 8

cells = []
for size, which in ((15, 2), (15, 0), (13, 1), (13, 0)):
    x, y, r = HEADS[which]
    photo = ImageOps.exif_transpose(Image.open(sys.argv[1 + which])).convert('L').crop((x - r, y - r, x + r, y + r))
    big = photo.resize((size * UP,) * 2, Image.LANCZOS)
    shrink = lambda image: np.asarray(image.resize((size, size), Image.BOX)).astype(np.float32) / 255
    q = shrink(big)
    q = q + .5 * (q - shrink(big.filter(ImageFilter.GaussianBlur(1.4 * UP))))  # 육각 볼트(screws.py)와 같은 만큼만 다듬는다
    v, u = np.mgrid[:size, :size] + .5 - size / 2
    on = np.hypot(u, v) <= size / 2 + .1
    low, high = np.percentile(q[on], (4, 95))
    pad = (CELL - size) // 2
    out = np.zeros((CELL, CELL, 4), np.uint8)
    out[pad:pad + size, pad:pad + size, :3] = (np.clip((q - low) / (high - low), 0, 1) * 255)[..., None]
    out[pad:pad + size, pad:pad + size, 3] = 255 * on
    cells.append(out)
Image.fromarray(np.hstack(cells)).save(sys.argv[4], lossless=True, exact=True, method=6)
