"""목차의 종이 두 장과 배경 그림을 게임에 넣을 크기로 뽑는다.

사진 두 장(구겨진 A4)은 반듯하게 편 다음 넓은 밝기 차이를 빼고 주름만 남긴다. 값 v(0~255)는 v / 255 * .26 - .2 만큼의 밝기 차이다.
배경은 레벨 화면과 같은 블렌더 장면(art-source/machine)에서 앞 고리와 막대를 숨기고 960x540으로 렌더한 회색 그림이다.

    python3 extract.py 종이1.jpg 종이2.jpg 배경.png 나갈폴더
"""
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps

# 사진에서 종이 네 귀퉁이(왼쪽 위부터 시계 방향). 사진 폭 1512픽셀 기준
CORNERS = [[(104, 62), (1408, 60), (1474, 1968), (98, 1970)], [(92, 52), (1402, 60), (1446, 1950), (72, 1956)]]
SIZE = (374, 608)


def creases(path, corners):
    photo = np.array(ImageOps.exif_transpose(Image.open(path)).convert("RGB"))
    k, w, h = photo.shape[1] / 1512, 860, 1216
    flat = cv2.warpPerspective(photo, cv2.getPerspectiveTransform(np.float32(corners) * k, np.float32([(0, 0), (w, 0), (w, h), (0, h)])), (w, h), flags=cv2.INTER_AREA)
    gray = flat.astype(np.float32) @ np.float32([.2, .6, .2]) / 255
    d = gray / cv2.GaussianBlur(gray, (0, 0), 150, borderType=cv2.BORDER_REFLECT) - 1
    # 종이에 붙은 검은 티를 지운다
    smooth = cv2.medianBlur(d, 5)
    speck = cv2.dilate((np.abs(d - cv2.blur(smooth, (15, 15))) > .07).astype(np.uint8), np.ones((5, 5), np.uint8))
    speck[:, :16] = speck[:, -16:] = 0
    return cv2.resize(np.where(speck > 0, cv2.blur(smooth, (25, 25)), d), SIZE, interpolation=cv2.INTER_AREA)


if __name__ == "__main__":
    first, second, backdrop, out = sys.argv[1:]
    for i, (path, gain) in enumerate(((first, 1.0), (second, 1.25))):
        d = creases(path, CORNERS[i]) * gain
        Image.fromarray(np.uint8(np.clip((d + .2) / .26, 0, 1) * 255 + .5)).save(f"{out}/paper-{i + 1}.webp", quality=88, method=6)
    Image.open(backdrop).convert("L").save(f"{out}/backdrop.webp", quality=82, method=6)
