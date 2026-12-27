"""이름표에 붙일 손글씨를 사진에서 딴다. 물감이 묻은 정도를 알파에 담는다.

    python3 words.py 글씨.jpg ../../src/assets/side/word-challenge.webp

흰 종이에 쓴 글씨 하나가 찍힌 사진을 받는다. 종이의 밝기는 자리마다 다르므로 둘레의 종이와 견주어 잰다.
"""
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps

HEIGHT = 160  # 게임에서 가장 큰 이름표의 네 배쯤

rgb = np.asarray(ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB')).astype(np.float32)
green = cv2.GaussianBlur(rgb[..., 1], (0, 0), 1)  # 붉은 물감은 녹색에서 가장 어둡다
k = 9
small = cv2.resize(green, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA)
paper = cv2.resize(cv2.GaussianBlur(cv2.dilate(small, np.ones((25, 25))), (0, 0), 8), green.shape[::-1])
wet = np.clip((paper - green - 16) / 145, 0, 1)
wet = cv2.morphologyEx(wet, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))  # 번들거리는 점은 메운다
count, label, stats, _ = cv2.connectedComponentsWithStats(np.uint8(wet > .35), connectivity=8)
big = np.isin(label, [i for i in range(1, count) if stats[i, 4] > 900])
wet *= cv2.dilate(np.uint8(big), np.ones((31, 31)))  # 종이의 티는 버린다
ys, xs = np.nonzero(big)
wet = wet[ys.min() - 6:ys.max() + 7, xs.min() - 6:xs.max() + 7]
wet = cv2.resize(wet, (round(wet.shape[1] * HEIGHT / len(wet)), HEIGHT), interpolation=cv2.INTER_AREA)
out = np.zeros((*wet.shape, 4), np.uint8)
out[..., 3] = np.uint8(wet * 255 + .5)
Image.fromarray(out).save(sys.argv[2], lossless=True, exact=True, method=6)
print(out.shape)
