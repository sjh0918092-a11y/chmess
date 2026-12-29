"""도전 버튼의 택트 스위치를 사진에서 딴다. 스위치를 붙들고 있던 점토는 뺀다.

    python3 switch.py 스위치.jpg ../../src/assets/side/switch.webp [미리보기.png]

빛은 오른쪽 위에서 온다. 몸통과 단추의 자리는 paint.ts의 TACT에 적었다. 오려 낸 자리(CROP)를 바꾸면 함께 고친다.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
CROP = (790, 560, 1320, 810)
img = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('L').crop(CROP)
w, h = img.size; K = 6
# 몸통의 윤곽은 세 배로 키워 본 사진에서 잰 자리다
m = Image.new('L', (w*K, h*K)); d = ImageDraw.Draw(m); s = lambda *v: [x/3*K for x in v]
def rr(x0, y0, x1, y1, r): d.rounded_rectangle(s(x0, y0, x1, y1), r/3*K, fill=255)
rr(524,68,1081,628,22)
a = np.asarray(m.resize((w, h), Image.BOX)).copy()
# 다리는 사진에 찍힌 윤곽 그대로 딴다. 점토는 푸르스름하고, 다리는 누렇거나 점토보다 어둡거나 반짝인다
rgb = np.asarray(ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB').crop(CROP).filter(ImageFilter.MedianFilter(3))).astype(float)
metal = (rgb[..., 0] - rgb[..., 2] > 6) | (rgb.mean(2) < 62) | (rgb.mean(2) > 120)
for x0, y0, x1, y1 in ((22, 30, 175, 63), (22, 168, 175, 202), (360, 28, 510, 63), (360, 165, 500, 200)):
    for x in range(x0, x1):
        on = np.flatnonzero(metal[y0:y1, x])
        if len(on): a[y0 + on[0]:y0 + on[-1] + 1, x] = 255
g = np.asarray(img.filter(ImageFilter.MedianFilter(3))).astype(np.float32)/255
q = np.clip((g-.085)/(.50-.085), 0, 1)
out = np.dstack([(q*255).astype(np.uint8)]*3+[a]); im = Image.fromarray(out, 'RGBA')
im.save(sys.argv[2], lossless=True, exact=True)
if len(sys.argv) > 3:
    bg = Image.new('RGBA', (w, h), (60, 90, 60, 255)); bg.alpha_composite(im); bg.resize((w*3, h*3), 3).save(sys.argv[3])
