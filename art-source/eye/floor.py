"""개안의 타일 바닥을 사진에서 뽑는다. 원본 사진에는 사람과 진열대가 찍혀 있어 저장소에 두지 않는다.

    python3 floor.py 바닥사진.jpg ../../src/assets/eye/floor.webp [금의 세기]

줄눈이 만나는 점으로 타일을 하나씩 반듯하게 펴고, 형광등이 비친 큰 얼룩만 눌러 이어 붙인다.
타일의 금은 게임의 점보다 가늘어 줄이면 사라지므로, 따로 찾아 사진에서 보이는 만큼만 옅게 얹는다. 줄눈은 게임이 칸에 맞춰 긋는다(src/views/eyeView.ts).
"""
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps

# 줄눈: (사진 한가운데를 지나는 자리, 기울기)
ACROSS = [(121.8, .0299), (473.4, .0258), (815.3, .0258), (1149.8, .0260), (1481.4, .0214)]
DOWN = [(159.0, 0), (503.8, -.0088), (848.1, -.0217), (1184.8, -.0306), (1524.0, -.0433), (1862.9, -.0523)]
# (열, 행). 사람과 진열대가 걸친 타일은 뺀다
CLEAN = [(0, 0)] + [(c, r) for c in (1, 2) for r in range(5)] + [(3, 0), (3, 1), (3, 2)]
# 게임의 크기: 판 한 변 736에서 칸 108, 그림은 그 1.5배로 담는다
TILE, WIDTH, HEIGHT, OFFSET = 162, 1185, 1104, 66
GROUT = 9  # 타일 가장자리에서 줄눈과 모서리를 피하는 폭(사진 픽셀)
LEVEL = .97  # 바닥의 밝기


def cross(c, r):
    (x0, sx), (y0, sy) = ACROSS[c], DOWN[r]
    y = (y0 + sy * (x0 - 756 - sx * 1008)) / (1 - sx * sy)
    return x0 + sx * (y - 1008), y


def ridges(flat):
    """가늘고 어두운 줄이 있는 자리"""
    out = np.zeros_like(flat)
    for sigma in (2.6, 4.):
        b = cv2.GaussianBlur(flat, (0, 0), sigma)
        xx, yy, xy = (cv2.Sobel(b, cv2.CV_32F, *d, ksize=3) for d in ((2, 0), (0, 2), (1, 1)))
        out = np.maximum(out, ((xx + yy) / 2 + np.sqrt(((xx - yy) / 2) ** 2 + xy ** 2)) * sigma ** 2)
    out = np.minimum(out, np.percentile(out, 97))
    return (out - out.mean()) / out.std()


def veins(flats):
    """공장 무늬라 모든 타일의 금이 같고 방향만 다르다. 방향과 자리를 맞춰 평균 내면 빛과 때는 지워지고 금만 남는다.
    (금 그림(0~1), 타일마다의 90도 회전 수)"""
    maps, pad = [ridges(f) for f in flats], 24
    mean, turns = maps[0], [0] * len(maps)
    for _ in range(4):
        total = np.zeros_like(mean)
        for k, m in enumerate(maps):
            best = None
            for turn in range(4):
                r = np.rot90(m, turn).copy()
                score = cv2.matchTemplate(cv2.GaussianBlur(r, (0, 0), 3), cv2.GaussianBlur(mean, (0, 0), 3)[pad:-pad, pad:-pad], cv2.TM_CCOEFF_NORMED)
                _, high, _, (x, y) = cv2.minMaxLoc(score)
                if best is None or high > best[0]: best = (high, turn, np.roll(r, (pad - y, pad - x), (0, 1)))
            turns[k] = best[1]; total += best[2]; scores[k] = best[0]
        mean = total / len(maps)
    q = cv2.GaussianBlur(mean, (0, 0), 1.6)
    low, high = np.percentile(q, (90, 99.3))
    line = np.clip((q - low) / (high - low), 0, 1)
    count, label, stats, _ = cv2.connectedComponentsWithStats(np.uint8(line > 0), connectivity=8)
    line *= np.isin(label, [k for k in range(1, count) if max(stats[k, 2], stats[k, 3]) > 90])
    return line, turns


scores = {}
photo, target, amount = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else .34
gray = np.asarray(ImageOps.exif_transpose(Image.open(photo)).convert('L')).astype(np.float32) / 255
flats = []
for c, r in CLEAN:
    g = GROUT
    corners = np.float32([np.add(cross(c, r), (g, g)), np.add(cross(c + 1, r), (-g, g)), np.add(cross(c + 1, r + 1), (-g, -g)), np.add(cross(c, r + 1), (g, -g))])
    flats.append(cv2.warpPerspective(gray, cv2.getPerspectiveTransform(corners, np.float32([(0, 0), (4, 0), (4, 4), (0, 4)]) * TILE), (4 * TILE, 4 * TILE)))
line, turns = veins(flats)
print('겹친 정도', [round(float(v), 2) for v in scores.values()], turns)
tiles, small = [], cv2.resize(line, (TILE, TILE), interpolation=cv2.INTER_AREA)
for flat, turn in zip(flats, turns):
    flat = cv2.resize(flat, (TILE, TILE), interpolation=cv2.INTER_AREA)
    low = cv2.GaussianBlur(flat, (0, 0), 26, borderType=cv2.BORDER_REFLECT)
    tiles.append(flat - low + .25 * (low - low.mean()) - amount * np.rot90(small, -turn))

pick = np.random.default_rng(5)
floor = np.zeros((HEIGHT + 2 * TILE, WIDTH + 2 * TILE), np.float32)
rows, cols = HEIGHT // TILE + 2, WIDTH // TILE + 2
used = np.full((rows, cols), -1)
for r in range(rows):
    for c in range(cols):
        near = {int(v) for v in used[max(0, r - 2):r + 1, max(0, c - 2):c + 3].ravel()}
        used[r, c] = k = pick.choice([i for i in range(len(tiles)) if i not in near] or range(len(tiles)))
        tile = tiles[k][::-1, ::-1] if pick.random() < .5 else tiles[k]
        floor[r * TILE:(r + 1) * TILE, c * TILE:(c + 1) * TILE] = LEVEL + tile + pick.normal(0, .012)
floor = floor[TILE - OFFSET:TILE - OFFSET + HEIGHT, TILE - OFFSET:TILE - OFFSET + WIDTH]
Image.fromarray(np.uint8(np.clip(floor, 0, 1) * 255 + .5)).save(target, quality=72, method=6)
