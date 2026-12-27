"""종이를 박는 볼트를 사진에서 딴다. 게임의 점 하나가 그림의 픽셀 하나다.

    python3 screws.py 볼트1.jpg 볼트2.jpg ../../src/assets/side/screws.webp

사진의 빛이 오른쪽 위에서 와서 돌리지 않고 쓴다. 큰 것 둘(지름 13)과 작은 것 둘(11)을 15x15 칸에 차례로 담는다.
"""
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps

HEADS = [(794.5, 1089, 55), (735.5, 1118.5, 60)]  # 사진마다 머리의 가운데와 반지름
CELL, UP = 15, 8

cells = []
for size in (13, 11):
    for path, (cx, cy, r) in zip(sys.argv[1:3], HEADS):
        g = np.asarray(ImageOps.exif_transpose(Image.open(path)).convert('L')).astype(np.float32) / 255
        Y, X = np.mgrid[:g.shape[0], :g.shape[1]].astype(np.float32)
        u, v = (X - cx) / r, (Y - cy) / r
        # 육각 홈은 줄이면 사라져 쇠구슬처럼 보이므로 미리 어둡게 가라앉힌다
        hexagon = np.hypot(u, v) * np.cos(((np.arctan2(v, u) + .35) % (np.pi / 3)) - np.pi / 6)
        g = g * (1 - .72 / (1 + np.exp(np.clip((hexagon - .47) * 30, -50, 50))))
        k = size / (2 * r) * UP
        big = cv2.warpAffine(g, np.float32([[k, 0, CELL / 2 * UP - cx * k], [0, k, CELL / 2 * UP - cy * k]]), (CELL * UP, CELL * UP))
        q = cv2.resize(big, (CELL, CELL), interpolation=cv2.INTER_AREA)
        q = q + .5 * (q - cv2.GaussianBlur(q, (0, 0), 1.4))
        Y, X = np.mgrid[:CELL, :CELL]
        on = np.hypot(X + .5 - CELL / 2, Y + .5 - CELL / 2) <= size / 2 + .1
        low, high = np.percentile(q[on], (4, 95))
        out = np.zeros((CELL, CELL, 4), np.uint8)
        out[..., :3] = (np.clip((q - low) / (high - low), 0, 1) * 255)[..., None]; out[..., 3] = 255 * on
        cells.append(out)
Image.fromarray(np.hstack(cells)).save(sys.argv[3], lossless=True, exact=True, method=6)
