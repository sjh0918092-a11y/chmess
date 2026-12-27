"""체스판 사진(board-4·board-5.webp)에서 테두리의 밝은 자투리를 지운다.

칸과 나무 사이의 밝은 상감 띠는 사진을 이어 붙인 자리마다 어긋나 있고, 바깥 가장자리에는 책상이 남아 있다.
나무와 띠를 네 변에서 따로 떼어 고른 폭으로 다시 짜고(네 모서리는 45도로 맞댄다), 칸에 묻은 띠는 바로 옆 나무로 덮는다.

  git show 724b952:src/assets/fertilization/board-4.webp > 원본/board-4.webp   # 5도 같은 방법
  python3 board.py 원본 ../../src/assets/fertilization
"""
import sys
from pathlib import Path
import cv2
import numpy as np

RIM = 65  # 테두리 폭. src/ui/photoBoard.ts의 RIM × 칸 폭 100px
OUTER = dict(left=5, top=4, right=6, bottom=9)  # 바깥에서 책상이 비치는 폭
WOOD = 51  # 바깥에서 여기까지가 나무
SPILL = dict(left=3, top=4, right=3, bottom=6)  # 칸 안으로 넘어온 상감 선의 폭
INLAY = 8  # 상감 띠의 폭
BAND = slice(59, 62)  # 사진에서 띠의 가운데


def side(photo, name):
    """바깥쪽이 위로 오게 돌린 테두리 한 변"""
    turned = np.rot90(photo, dict(top=0, right=1, bottom=2, left=3)[name])
    s = len(photo)
    strip = turned[OUTER[name]:WOOD, RIM + 4:s - RIM - 4]
    strip = cv2.resize(strip, (s, RIM - INLAY), interpolation=cv2.INTER_CUBIC)
    band = cv2.GaussianBlur(turned[BAND, RIM + 4:s - RIM - 4].mean(0, keepdims=True), (0, 0), 6)
    whole = np.zeros((s, s), np.float32)
    whole[:RIM - INLAY] = strip
    whole[RIM - INLAY:RIM] = cv2.resize(band, (s, 1))
    return np.rot90(whole, -dict(top=0, right=1, bottom=2, left=3)[name])


def clean(photo):
    s = len(photo)
    cells = photo[RIM + SPILL['top']:s - RIM - SPILL['bottom'], RIM + SPILL['left']:s - RIM - SPILL['right']]
    out = cv2.copyMakeBorder(cells, RIM + SPILL['top'], RIM + SPILL['bottom'], RIM + SPILL['left'], RIM + SPILL['right'], cv2.BORDER_REFLECT)
    y, x = np.mgrid[:s, :s]
    depth = dict(top=y, left=x, bottom=s - 1 - y, right=s - 1 - x)
    nearest = np.minimum.reduce(list(depth.values()))
    for name, d in depth.items():
        out = np.where((d == nearest) & (d < RIM), side(photo, name), out)
    return out


source, target = Path(sys.argv[1]), Path(sys.argv[2])
for n in (4, 5):
    photo = cv2.imread(str(source / f'board-{n}.webp'), cv2.IMREAD_GRAYSCALE).astype(np.float32)
    cv2.imwrite(str(target / f'board-{n}.webp'), np.clip(clean(photo), 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
