"""옆에서 렌더링한 등뼈(10_T3.png ~ 19_T12.png, 1024px, 투명 배경)를 한 장으로 모은다.

    python3 spine.py 렌더링한_폴더 ../../src/assets/spine/spine.webp

머리 쪽이 오른쪽으로 오게 눕히고, 뼈마다 기운 것을 펴고, 몸통의 너비를 똑같이 맞춘다(큰 뼈가 2로 보이지 않게).
대비와 밝기, 좌우는 바꾸지 않는다. 마지막에 찍는 숫자를 src/views/spineView.ts의 BONES에 적는다.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
TILT = dict(T3=-19, T4=-9, T5=-7, T6=-4, T7=0, T8=3, T9=9, T10=12, T11=13, T12=15)  # 눈으로 맞춘 각도
BODY = 96
parts, spots, x = [], [], 0
for i, (name, tilt) in enumerate(TILT.items()):
    im = Image.open(Path(sys.argv[1]) / f'{i + 10:02d}_{name}.png').convert('RGBA').rotate(-90 + tilt, Image.BICUBIC, expand=True)
    im = im.crop(im.getchannel('A').getbbox())
    solid = np.asarray(im)[..., 3] > 128
    body = np.nonzero(solid[int(im.height * .08):int(im.height * .3)].mean(0) > .5)[0]  # 위쪽의 몸통만 본다
    k = BODY / (body[-1] + 1 - body[0]); w, h = round(im.width * k), round(im.height * k)
    a = np.asarray(im, float) / 255; a[..., :3] *= a[..., 3:]
    a = np.stack([np.asarray(Image.fromarray(a[..., c].astype(np.float32)).resize((w, h), Image.LANCZOS)) for c in range(4)], -1)
    alpha = np.clip(a[..., 3], 0, 1); gray = np.clip(a[..., :3].mean(-1) / np.maximum(alpha, 1e-3), 0, 1)
    parts.append(np.stack([gray, gray, gray, alpha], -1)); spots.append([x, w, h, round(body[0] * k)]); x += w + 2
sheet = np.zeros((max(s[2] for s in spots), x, 4))
for part, (left, w, h, _) in zip(parts, spots): sheet[:h, left:left + w] = part
Image.fromarray((sheet * 255).astype(np.uint8)).save(sys.argv[2], lossless=True)
print(spots)
