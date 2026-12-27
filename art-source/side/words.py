"""이름표에 붙일 손글씨를 사진에서 딴다. 물감이 묻은 정도를 알파에 담는다.

    python3 words.py --dry 도전.jpg ../../src/assets/side/word-challenge.webp
    python3 words.py 선후.jpg ../../src/assets/side/word-first.webp ../../src/assets/side/word-second.webp

흰 종이에 쓴 글씨 사진을 받는다. --dry는 붓이 마르며 쓸린 자국을 결까지 그대로 남긴다. 받을 파일이 여럿이면 가장 넓게 벌어진 틈에서 왼쪽부터 나눈다. 종이의 밝기는 자리마다 다르므로 둘레의 종이와 견주어 잰다.
"""
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps

dry = '--dry' in sys.argv
if dry:
    sys.argv.remove('--dry')
HEIGHT = 160  # 게임에서 가장 큰 이름표의 네 배쯤

rgb = np.asarray(ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB')).astype(np.float32)
raw = rgb[..., 1]
green = cv2.GaussianBlur(raw, (0, 0), 1)  # 붉은 물감은 녹색에서 가장 어둡다
k = 9
small = cv2.resize(green, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA)
paper = cv2.resize(cv2.GaussianBlur(cv2.dilate(small, np.ones((25, 25))), (0, 0), 8), green.shape[::-1])
wet = np.clip((paper - (raw if dry else green) - 16) / 145, 0, 1)
if not dry:
    wet = cv2.morphologyEx(wet, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))  # 번들거리는 점은 메운다
count, label, stats, _ = cv2.connectedComponentsWithStats(np.uint8(wet > .35), connectivity=8)
big = np.isin(label, [i for i in range(1, count) if stats[i, 4] > 900])
reach = 75 if dry else 31
wet *= cv2.dilate(np.uint8(big), np.ones((reach, reach)))  # 종이의 티는 버린다
if dry:  # 글씨의 끝을 쓸린 자국까지로 잡는다
    big = cv2.GaussianBlur(wet, (0, 0), 3) > .12
used = np.nonzero(big.any(0))[0]
gaps = np.diff(used)
cuts = sorted(int(used[i] + gaps[i] // 2) for i in np.argsort(gaps)[::-1][:len(sys.argv) - 3])
for path, x0, x1 in zip(sys.argv[2:], [0, *cuts], [*cuts, big.shape[1]]):
    ys, xs = np.nonzero(big[:, x0:x1])
    word = wet[max(0, ys.min() - 6):ys.max() + 7, max(x0, x0 + xs.min() - 6):x0 + xs.max() + 7]
    word = cv2.resize(word, (round(word.shape[1] * HEIGHT / len(word)), HEIGHT), interpolation=cv2.INTER_AREA)
    out = np.zeros((*word.shape, 4), np.uint8)
    out[..., 3] = np.uint8(word * 255 + .5)
    Image.fromarray(out).save(path, lossless=True, exact=True, method=6)
    print(path, out.shape)
