"""선공·후공 버튼에 두르는 쇠테를 엘리베이터 비상벨 버튼 사진에서 딴다. 바깥의 크롬 테만 쓰고 안쪽의 은색 테와 종, 점자는 뺀다.

    python3 bezel.py 비상벨.jpg ../../src/assets/side/bezel.webp

밝기와 대비, 각도, 좌우는 사진 그대로다. 테의 바깥 원과 안쪽 구멍의 자리는 paint.ts의 BEZEL에 적었다. 비스듬히 찍혀서 구멍이 조금 아래에 있다.
"""
import sys
import numpy as np
from PIL import Image, ImageOps
X, Y, R = 1246, 438, 415     # 테의 바깥 원(사진의 픽셀)
DROP, HOLE = 8, 361          # 구멍의 가운데가 내려온 만큼과 반지름
SIZE = 312
img = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('L').crop((X - R, Y - R, X + R, Y + R)).resize((SIZE, SIZE), Image.BOX)
y, x = (np.mgrid[:SIZE, :SIZE] + .5) * 2 * R / SIZE - R
keep = (np.hypot(x, y - DROP) > HOLE - 14) & (np.hypot(x, y) < R + 14)  # 줄일 때 둘레의 점이 어두워지지 않게 조금 넉넉히 남긴다
Image.fromarray(np.where(keep, np.asarray(img), 0).astype(np.uint8)).convert('RGB').save(sys.argv[2], lossless=True)
