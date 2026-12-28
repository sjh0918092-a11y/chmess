"""수순 테이프 뒤의 오톨도톨한 쇠판을 사진에서 뽑는다. 게임의 점 하나가 그림의 픽셀 하나다.

    python3 pebble.py 쇠판.jpg 나갈폴더

오톨도톨한 결과 넓은 얼룩만 남긴 값을 -.5~.5로 담는다. 물건이 놓이지 않은 왼쪽만 쓴다.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

SPOT, PER_DOT = (165, 520, 725, 1390), 2.6

if __name__ == "__main__":
    path, out = sys.argv[1:]
    sheet = Image.open(path).convert("L").crop(SPOT)
    sheet = sheet.resize((int(sheet.width / PER_DOT), int(sheet.height / PER_DOT)), Image.BOX)
    fine, near, far = (np.asarray(im, float) for im in (sheet, *(sheet.filter(ImageFilter.GaussianBlur(r)) for r in (9, 40))))
    grain, stain = fine - near, near - far
    value = 128 + grain / grain.std() * 34 + stain / stain.std() * 14
    Image.fromarray(np.uint8(np.clip(value, 0, 255))).save(f"{out}/pebble.webp", quality=90, method=6)
