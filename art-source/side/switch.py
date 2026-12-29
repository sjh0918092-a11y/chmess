"""도전 버튼의 택트 스위치를 사진에서 딴다. 스위치를 붙들고 있던 점토는 뺀다.

    python3 switch.py 스위치.jpg 나사.jpg ../../src/assets/side/switch.webp [미리보기.png]

몸통 귀퉁이의 검은 돌기 넷은 지우고 십자 나사를 박는다. 나사는 한 개를 찍은 것이라 저마다 다르게 돌려 쓴다.
빛은 오른쪽 위에서 온다. 몸통과 단추의 자리는 paint.ts의 TACT에 적었다. 오려 낸 자리(CROP)를 바꾸면 함께 고친다.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
CROP = (790, 560, 1320, 810)
img = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('L').crop(CROP)
w, h = img.size; K = 6
# 윤곽은 세 배로 키워 본 사진에서 잰 자리다. 다리 넷과 몸통
m = Image.new('L', (w*K, h*K)); d = ImageDraw.Draw(m); s = lambda *v: [x/3*K for x in v]
def rr(x0, y0, x1, y1, r): d.rounded_rectangle(s(x0, y0, x1, y1), r/3*K, fill=255)
rr(76,103,560,181,34); rr(76,520,560,600,36); rr(1060,515,1488,592,34); rr(1060,100,1440,178,14)
p = s(1380,97,1450,94,1520,142,1450,182,1380,178); d.polygon(list(zip(p[::2], p[1::2])), fill=255)
rr(524,68,1081,628,22)
a = np.asarray(m.resize((w, h), Image.BOX))
g = np.asarray(img.filter(ImageFilter.MedianFilter(3))).astype(np.float32)/255
q = np.clip((g-.085)/(.50-.085), 0, 1)

# ---------- 귀퉁이의 나사 ----------
STUDS = [(199, 50, 8), (333.3, 49, 52), (199, 182.7, 71), (333.3, 183.3, 27)]  # 돌기의 가운데와, 나사를 돌리는 각도
HEAD, RADIUS = (982, 582, 73), 22  # 나사 사진 속 머리의 가운데와 반지름, 옮겨 박을 반지름
# 십자 홈의 윤곽. 홈 안의 반사광 때문에 밝기로는 끊겨서, 나사 사진에서 자리를 재어 적었다
SLOT = [(962, 543), (979, 541), (983, 565), (992, 571), (1018, 566), (1022, 582), (1001, 589), (998, 596), (998, 619), (981, 619), (978, 602), (968, 599), (940, 600), (935, 585), (956, 580), (965, 571)]
hx, hy, hr = HEAD
photo = ImageOps.exif_transpose(Image.open(sys.argv[2])).convert('L').crop((hx-hr, hy-hr, hx+hr, hy+hr)).resize((RADIUS*2*K,)*2, Image.BOX)
zoom = RADIUS*K/hr
cross = Image.new('L', photo.size)
ImageDraw.Draw(cross).polygon([((x-hx+hr)*zoom, (y-hy+hr)*zoom) for x, y in SLOT], fill=255)
cross = cross.filter(ImageFilter.MaxFilter(5))
noise = np.random.default_rng(1)
Y, X = np.mgrid[:h, :w] + .5
for x, y, turn in STUDS:
    d = np.hypot(X-x, Y-y)
    q[d < 24] = np.clip(noise.normal(.50, .03, (d < 24).sum()), 0, 1)
    q = q*(1-.75*np.clip((RADIUS+1.5-np.hypot(X-x+3, Y-y-3))/2, 0, 1))  # 왼쪽 아래로 지는 그림자
    head = np.asarray(photo.rotate(turn, Image.BICUBIC)).astype(np.float32)/255
    v, u = (np.mgrid[:RADIUS*2*K, :RADIUS*2*K]+.5)/K-RADIUS
    far = np.hypot(u, v)/RADIUS
    # 홈은 까맣게 가라앉히고 머리는 몸통보다 밝게 띄운다. 둘레는 둥글게 넘어가며 빛을 등진 쪽이 어둡다
    slot = np.asarray(cross.rotate(turn, Image.BICUBIC)).astype(np.float32)/255
    tone = .74+.5*np.clip(head-.42, -.2, .3)+.30*(u-v)/RADIUS/1.414*np.clip(far*1.3-.2, 0, 1)
    tone = np.clip(tone*(1-.97*slot), 0, 1)
    size = RADIUS*2
    x0, y0 = round(x-RADIUS), round(y-RADIUS)
    small = lambda z: np.asarray(Image.fromarray(z.astype(np.float32)).resize((size, size), Image.BOX))
    on, z = small(far < 1), small(tone)
    q[y0:y0+size, x0:x0+size] = q[y0:y0+size, x0:x0+size]*(1-on)+z*on

out = np.dstack([(q*255).astype(np.uint8)]*3+[a]); im = Image.fromarray(out, 'RGBA')
im.save(sys.argv[3], lossless=True, exact=True)
if len(sys.argv) > 4:
    bg = Image.new('RGBA', (w, h), (60, 90, 60, 255)); bg.alpha_composite(im); bg.resize((w*3, h*3), 3).save(sys.argv[4])
