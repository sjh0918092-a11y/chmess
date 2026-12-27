"""점무늬 손(src/assets/hand-parts)을 동판화 선으로 다시 새겨 해부도(plate.png)를 만든다.

python3 engrave.py ../../src/assets/hand-parts 나갈파일.png

한 점이 원본 한 픽셀이다. R에는 온전한 손의 선(1), 다 잘린 손의 선(2), 잘린 자리의 점선(4), 온전한 손의 자리(8), 잘린 손의 자리(16)를
비트로 담고, G에는 그 점이 몇 번째 손가락의 것인지(1~12, 손바닥과 글은 0)를 담는다. 화면은 손가락마다 골라 합친다.
배치와 숫자는 src/ui/handPartsLayout.ts와 같다. 필요: numpy, pillow, opencv
"""
import json
import sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

LEFT, TOP, WIDTH, HEIGHT, GAP, PULL, CAPTION = 31, 10, 192, 243, 30, 14, 20
W, H = WIDTH * 2 + GAP + PULL * 2, HEIGHT + PULL + CAPTION
SERIF = "/usr/share/fonts/truetype/liberation/LiberationSerif-%s.ttf"
folder, out = sys.argv[1:3]
sheet, parts = np.array(Image.open(f"{folder}/hand.png").convert("RGBA")), json.load(open(f"{folder}/hand.json"))


def blur(a, s):
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), s, borderType=cv2.BORDER_REPLICATE)


def paste(to, name, flip):
    p = parts[name]
    piece = sheet[p["sy"]:p["sy"] + p["h"], p["sx"]:p["sx"] + p["w"]]
    x, y = p["x"] - LEFT, p["y"] - TOP + PULL
    x = PULL + (WIDTH + GAP + WIDTH - x - p["w"] if flip else x)
    piece = piece[:, ::-1] if flip else piece
    on = piece[..., 3] > 127
    to[y:y + p["h"], x:x + p["w"]][on] = piece[on]
    mask = np.zeros((H, W), bool)
    mask[y:y + p["h"], x:x + p["w"]] = on
    return mask


def compose(cut):
    image, owner = np.zeros((H, W, 4), np.uint8), np.zeros((H, W), np.uint8)
    for flip in (False, True):
        paste(image, "palm", flip)
    for i in range(12):
        flip = i >= 6
        owner[paste(image, f"{'cut' if cut else 'finger'}_{(11 - i if flip else i) + 1}", flip)] = i + 1
    return image, owner


def engrave(image, S=6, period=4.0, angle=20, scale=1):
    """점무늬에서 명암을 되살려, 결을 따라 휘는 선으로 긋는다. 어두울수록 선이 굵고 엇갈린다."""
    light, alpha = image[..., :3].mean(-1) / 255, image[..., 3].astype(np.float32) / 255
    tone = np.clip(blur(light * alpha, scale * 1.35) / (blur(alpha, scale * 1.35) + 1e-4), 0, 1)
    up = lambda q, how=cv2.INTER_CUBIC: cv2.resize(q, (W * S, H * S), interpolation=how)
    T, inside = up(tone), up(blur(alpha, .5)) > .5
    dist = cv2.distanceTransform(inside.astype(np.uint8), cv2.DIST_L2, 5) / S
    dome, soft = blur(np.sqrt(np.minimum(dist, 34) * 34), S * 3), blur(T, S * 3)
    y, x = np.mgrid[0:H * S, 0:W * S].astype(np.float32) / S
    dark = np.clip((.97 - T) / .9, 0, 1) ** 1.05

    def lines(deg, p, bend, amount):
        t = np.radians(deg)
        phase = (y * np.cos(t) - x * np.sin(t) + bend * dome + 3 * soft) / p
        return np.abs(phase % 1 - .5) * 2 < amount

    ink = lines(angle, period, .28, np.where(dark > .1, np.clip(dark * .86 + .06, 0, 1), 0))
    ink |= lines(angle + 62, period * 1.05, -.2, np.where(dark > .5, dark - .38, 0)) | (dark > .9)
    edge = ~cv2.erode(inside.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * S + 1, 2 * S + 1))).astype(bool)
    edge[(PULL + HEIGHT - 1) * S - S // 2:] = False  # 손목은 끊지 않고 열어 둔다
    small = lambda q: cv2.resize(q.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA) > .5
    return small((ink | edge) & inside), small(inside)


def write(mask, at, words, face, size, anchor):
    image = Image.new("1", (W, H))
    draw = ImageDraw.Draw(image)
    draw.fontmode = "1"
    draw.text(at, words, font=ImageFont.truetype(SERIF % face, size), fill=1, anchor=anchor)
    mask |= np.asarray(image)


(whole, own), (stumps, own_cut) = compose(False), compose(True)
full, body = engrave(whole)
cut, rest = engrave(stumps)
owner = np.where(own > 0, own, own_cut)
# 윤곽이 반 점쯤 번진 자리도 가까운 손가락의 것으로 친다
near = cv2.dilate(owner, np.ones((3, 3), np.uint8))
owner = np.where((owner == 0) & (whole[..., 3] == 0) & (body | rest), near, owner).astype(np.uint8)
ghost = np.zeros((H, W), bool)
for i in range(1, 13):
    gone = cv2.morphologyEx(((owner == i) & body & ~rest).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    for line in cv2.findContours(gone, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
        for k, (px, py) in enumerate(line[:, 0]):
            ghost[py, px] |= k % 5 < 3
for mask in (full, cut):
    write(mask, (PULL + 60, H - 10), "Fig. 1.", "Italic", 15, "mm")
    write(mask, (W - PULL - 60, H - 10), "Fig. 2.", "Italic", 15, "mm")
    write(mask, (W - PULL + 4, 8), "TAB. I.", "Regular", 14, "rm")
bits = full * 1 + cut * 2 + ghost * 4 + body * 8 + rest * 16
Image.fromarray(np.dstack([bits, owner, np.zeros_like(owner)]).astype(np.uint8)).save(out, optimize=True)
print(W, H)
