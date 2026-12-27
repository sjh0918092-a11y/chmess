"""레벨 화면 양옆의 쇠를 사진에서 뽑는다. 게임의 점 하나가 그림의 픽셀 하나다(1920x1080에서 2픽셀).

    python3 extract.py 볼트쇠판.jpg 체크철판.jpg 형강.jpg 나갈폴더

밝기의 요철만 남긴 값 v를 0~1로 옮겨 담는다: (v - LOW) / (HIGH - LOW). 되돌리는 값은 src/ui/side/materials.ts에 있다.
체크 철판은 빛이 왼쪽에서 와서 좌우를 뒤집고, 볼트 쇠판은 오른쪽 위 볼트를 축으로 뒤집어 눕힌다. 게임의 빛은 오른쪽 위에서 온다.
"""
import itertools
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps

RANGE = {"tread": (-1, 1.2), "rust": (-.5, .5), "button": (-.6, .8), "beam": (-.4, .5)}


def photo(path):
    return np.array(ImageOps.exif_transpose(Image.open(path)).convert("RGB")).astype(np.float32) / 255


def relief(gray, size):
    return gray - cv2.GaussianBlur(gray, (0, 0), size, borderType=cv2.BORDER_REFLECT)


def crisp(q, amount=.9):
    return q + amount * (q - cv2.GaussianBlur(q, (0, 0), 1.3))


def calm(q, keep):  # 잔녹은 가라앉히고 큰 모양만 남긴다
    b = q.astype(np.float32)
    for _ in range(2):
        b = cv2.bilateralFilter(b, 5, .10, 1.6)
    return b + (q - b) * keep


def small(a, width, height):
    return cv2.resize(np.ascontiguousarray(a), (width, height), interpolation=cv2.INTER_AREA)


def seam(cost):
    d = cost.copy()
    for i in range(1, len(d)):
        d[i] += np.minimum(np.minimum(d[i - 1], np.r_[np.inf, d[i - 1][:-1]]), np.r_[d[i - 1][1:], np.inf])
    j = int(d[-1].argmin()); path = [j]
    for i in range(len(d) - 2, -1, -1):
        low = max(0, j - 1); j = low + int(d[i, low:j + 2].argmin()); path.append(j)
    return path[::-1]


def tread(path, per_dot=5.4, height=640):
    g = (photo(path) @ np.float32([.35, .5, .15]))[:, 10:1330][:, ::-1].copy()
    # 페인트 얼룩은 바로 아랫줄의 같은 무늬로 덮는다
    y0, y1, x0, x1 = 430, 590, 590, 730
    edge = np.ones((y1 - y0, x1 - x0), bool); edge[25:-25, 25:-25] = 0
    at = lambda dy, dx: g[y0 + dy:y1 + dy, x0 + dx:x1 + dx]
    base = at(0, 0)
    dy, dx = min(itertools.product(range(170, 225), range(-14, 15)), key=lambda p: ((at(*p) - at(*p).mean() - base + base[edge].mean()) ** 2)[edge].mean())
    w = np.zeros(base.shape, np.float32); w[18:-18, 18:-18] = 1; w = cv2.GaussianBlur(w, (0, 0), 7)
    q = at(dy, dx).copy(); q += base[edge].mean() - q[edge].mean(); g[y0:y1, x0:x1] = base * (1 - w) + q * w
    d = relief(cv2.GaussianBlur(g, (0, 0), 1.5), 70); d /= cv2.GaussianBlur(np.abs(d), (0, 0), 160) * 3 + .02
    t = cv2.resize(d, None, fx=1 / per_dot, fy=1 / per_dot, interpolation=cv2.INTER_AREA); out, lap = t, 26
    while len(out) < height:  # 돌기 줄 수가 맞는 곳을 찾아 아래로 이어 붙인다
        end = out[-lap:]
        dy, dx = min(itertools.product(range(60), range(-10, 11)), key=lambda p: ((np.roll(t[p[0]:p[0] + lap], p[1], 1) - end)[:, 12:-12] ** 2).mean())
        nxt = np.roll(t[dy:], dx, 1); joined = nxt.copy()
        for x, cut in enumerate(seam(cv2.GaussianBlur((nxt[:lap] - end) ** 2, (0, 0), .8).T)):
            joined[:cut, x] = end[:cut, x]
        out = np.vstack([out[:-lap], joined])
    out = cv2.GaussianBlur(out[:height, 12:-12].astype(np.float32), (0, 0), .5)
    return np.sign(out) * np.maximum(np.abs(out) - .30, 0)


def plate(path):
    im = photo(path); k = im.shape[1] / 1512
    corners = np.float32([(168, 182), (1428, 160), (1430, 1884), (130, 1868)]) * k
    flat = cv2.warpPerspective(im, cv2.getPerspectiveTransform(corners, np.float32([(0, 0), (1280, 0), (1280, 1700), (0, 1700)])), (1280, 1700), flags=cv2.INTER_AREA)
    g = flat @ np.float32([.3, .55, .15]); low = cv2.GaussianBlur(g, (0, 0), 110, borderType=cv2.BORDER_REFLECT)
    return (g - low * .75 - .25 * low.mean()).astype(np.float32)


def rust(d, height=140, width=220, patch=22, lap=7):  # 볼트와 원판을 뺀 평평한 녹을 조각조각 이어 붙인다
    r = np.random.default_rng(12)
    boxes = ((350, 20, 780, 390), (380, 1330, 1030, 1690), (1075, 400, 1265, 1370), (10, 430, 150, 1330))
    parts = [small(d[y0:y1, x0:x1], (x1 - x0) // 5, (y1 - y0) // 5) for x0, y0, x1, y1 in boxes]
    out = np.zeros((height + patch, width + patch), np.float32); step = patch - lap
    for y, x in itertools.product(range(0, height, step), range(0, width, step)):
        there = out[y:y + patch, x:x + patch]; best = None
        for _ in range(60):
            t = parts[r.choice(4, p=(.3, .4, .18, .12))]; a, b = r.integers(0, t.shape[0] - patch + 1), r.integers(0, t.shape[1] - patch + 1)
            q = t[a:a + patch, b:b + patch]; q = q - q.mean() * .7
            e = (((q - there)[:, :lap] ** 2).sum() if x else 0) + (((q - there)[:lap] ** 2).sum() if y else 0)
            if best is None or e < best[0]: best = (e, q)
        q, keep = best[1], np.ones((patch, patch), bool)
        if x:
            for i, j in enumerate(seam((q - there)[:, :lap] ** 2)): keep[i, :j] = 0
        if y:
            for i, j in enumerate(seam(((q - there)[:lap] ** 2).T)): keep[:j, i] = 0
        there[keep] = q[keep]
    return calm(out[:height, :width], .4)


def bolt(d, x, y, r, dots):  # 와셔째 동그랗게 오린다. 값이 아니라 밝기를 그대로 담는다
    k = dots / (2 * r); size = dots + 3; box = d[max(0, y - r - 14):y + r + 14, max(0, x - r - 14):min(1280, x + r + 14)]
    q = calm(crisp(cv2.resize(box, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)), .3)
    cx, cy = (x - max(0, x - r - 14)) * k, (y - max(0, y - r - 14)) * k
    out = np.zeros((size, size, 4), np.uint8); Y, X = np.mgrid[0:size, 0:size]
    u, v = (X + cx - size / 2 + .5).astype(int).clip(0, q.shape[1] - 1), (Y + cy - size / 2 + .5).astype(int).clip(0, q.shape[0] - 1)
    out[..., :3] = (np.clip(.46 + 2.4 * q[v, u], 0, 1) * 255)[..., None]; out[..., 3] = 255 * (np.hypot(X + .5 - size / 2, Y + .5 - size / 2) <= dots / 2 + .3)
    return out


if __name__ == "__main__":
    bolts, checker, channel, out = sys.argv[1:]
    d = plate(bolts)
    beam = relief((photo(channel) @ np.float32([.35, .5, .15]))[:1500, 150:1080], 140)[:, 100:470]
    maps = {"tread": tread(checker), "rust": rust(d), "button": calm(crisp(small(d[::-1, ::-1].T, 173, 130)), .3) * 1.15, "beam": crisp(small(beam, 14, 183)).T}
    for name, v in maps.items():
        low, high = RANGE[name]
        Image.fromarray(np.uint8(np.clip((v - low) / (high - low), 0, 1) * 255 + .5)).save(f"{out}/{name}.webp", lossless=name != "tread", quality=90, method=6)
    for name, spot in {"bolt-hex": (1083, 181, 176, 27), "bolt-nut": (178, 236, 172, 30)}.items():
        Image.fromarray(bolt(d, *spot)).save(f"{out}/{name}.webp", lossless=True, method=6)
