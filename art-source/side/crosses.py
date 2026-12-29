"""종이를 박는 십자 나사를 사진에서 딴다. 게임의 점 하나가 그림의 픽셀 하나다.

    python3 crosses.py 나사.jpg ../../src/assets/side/crosses.webp

사진의 빛은 왼쪽 위에서 오므로 좌우를 뒤집어 게임의 빛(오른쪽 위)에 맞춘다. 많이 돌리면 나사마다 빛의 방향이 달라 보이므로
조금씩만 기울여 홈의 각도를 달리한다. 큰 것 둘(지름 15)과 작은 것 둘(13)을 15x15 칸에 차례로 담는다.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageOps

CX, CY, R = 980, 582, 73  # 사진 속 머리의 가운데와 반지름
CELL, UP = 15, 8

photo = ImageOps.mirror(ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('L').crop((CX - 2 * R, CY - 2 * R, CX + 2 * R, CY + 2 * R)))
cells = []
for size, turn in ((15, -14), (15, 12), (13, 10), (13, -16)):
    big = photo.rotate(turn, Image.BICUBIC).crop((R, R, 3 * R, 3 * R)).resize((size * UP,) * 2, Image.LANCZOS)
    q = np.asarray(big.resize((size, size), Image.BOX)).astype(np.float32) / 255
    soft = np.asarray(big.filter(ImageFilter.GaussianBlur(1.4 * UP)).resize((size, size), Image.BOX)).astype(np.float32) / 255
    q = q + .5 * (q - soft)  # 육각 볼트(screws.py)와 같은 만큼만 다듬는다
    v, u = np.mgrid[:size, :size] + .5 - size / 2
    on = np.hypot(u, v) <= size / 2 + .1
    low, high = np.percentile(q[on], (4, 95))
    pad = (CELL - size) // 2
    out = np.zeros((CELL, CELL, 4), np.uint8)
    out[pad:pad + size, pad:pad + size, :3] = (np.clip((q - low) / (high - low), 0, 1) * 255)[..., None]
    out[pad:pad + size, pad:pad + size, 3] = 255 * on
    cells.append(out)
Image.fromarray(np.hstack(cells)).save(sys.argv[2], lossless=True, exact=True, method=6)
