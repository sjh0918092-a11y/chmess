"""쓰러진 콘을 여러 각도에서 렌더해 회색으로 모은다. street.py가 만든 서 있는 콘의 시트를 읽는다.

    python3 fallen.py ../../src/assets/street/cones.webp ../../src/assets/street/fallen.webp

몸통의 굵기와 표면(띠, 테이프, 페인트 자국)은 서 있는 콘의 사진을 그대로 입힌다. 사진에 없는 밑면과, 쓰러지며 묻은 흙때는 지어냈다.
몸통의 길이가 1이고, 밑판의 모서리와 꼭대기가 바닥에 닿게 눕힌다.
원근 없이 조금 위에서 내려다보고, 빛은 오른쪽 위 앞에서 온다. 점무늬는 게임이 찍는다.
마지막에 찍는 숫자를 src/views/coneView.ts의 FALLEN에 적는다.
"""
import sys
from functools import lru_cache
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates
# 시트에서의 [왼쪽, 너비, 높이], 밑판의 반 변, 턱의 반지름. 빨간 콘과 주황 콘
CONES = [(0, 422, 608, .27, .207), (424, 390, 578, .255, .21)]
FOOT = .07                      # 서 있는 그림에서 밑판의 가운데가 바닥보다 올라온 만큼
THICK, ROUND, WALL = .03, .05, .012  # 밑판의 두께와 둥근 모서리, 벽의 두께
RISE = np.radians(16)           # 내려다보는 각도
# 바닥이 보는 사람 쪽에서 비켜 난 각도. 0이면 바닥이 정면이다. 음수면 꼭대기가 왼쪽, 양수면 오른쪽.
# 게임은 두 콘을 번갈아 세우므로, 왼쪽으로 눕는 것은 주황 콘, 오른쪽은 빨간 콘이다
ANGLES = [-20, -35, -50, -68, 20, 35, 50, 68]
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
LIGHT = unit([.42, .55, .72])   # 화면의 오른쪽, 위, 앞

@lru_cache(None)
def lattice(seed): return np.random.default_rng(seed).random((16, 16)) * 2 - 1

def noise(x, y, size, seed):
    """-1~1의 부드러운 얼룩. size가 얼룩 하나의 크기"""
    i, j = np.floor(x / size).astype(int), np.floor(y / size).astype(int); f, g = x / size - i, y / size - j
    f, g, t = f * f * (3 - 2 * f), g * g * (3 - 2 * g), lattice(seed); at = lambda a, b: t[(i + a) & 15, (j + b) & 15]
    return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g

class Cone:
    """사진에서 잰 콘 하나"""
    def __init__(self, path, kind):
        x, w, h, self.side, self.collar = CONES[kind]
        sheet = np.asarray(Image.open(path).convert('RGBA'))[:h, x:x + w].astype(float) / 255
        self.gray, self.h, self.size = sheet[..., 0], h, h * (1 - FOOT)
        solid_ = sheet[..., 3] > .5; rows = np.arange(h)
        left = np.array([np.argmax(r) if r.any() else w / 2 for r in solid_]); right = np.array([w - 1 - np.argmax(r[::-1]) if r.any() else w / 2 for r in solid_])
        half, mid, z = (right - left) / 2, (right + left) / 2, self.z(rows); body = (z > .12) & (z < .985)
        line = np.polyfit(z[(z > .12) & (z < .5)], half[(z > .12) & (z < .5)], 1)
        self.zs = np.linspace(0, 1, 200); order = np.argsort(z[body])
        self.half = np.where(self.zs < .13, np.polyval(line, self.zs), np.interp(self.zs, z[body][order], gaussian_filter1d(half[body][order], 3)))
        self.mid = np.interp(self.zs, z[body][order], gaussian_filter1d(mid[body][order], 6))
    def z(self, row): return ((self.h - 1 - row) / self.h - FOOT) / (1 - FOOT)
    def radius(self, z): return np.interp(z, self.zs, self.half) / self.size
    def photo(self, z, across):
        """across는 -1(왼쪽 윤곽)~1(오른쪽 윤곽). 윤곽에 묻은 배경은 피한다"""
        z = np.clip(z, .125, .985); row = self.h - 1 - (z * (1 - FOOT) + FOOT) * self.h
        return map_coordinates(self.gray, [row, np.interp(z, self.zs, self.mid) + across * .9 * np.interp(z, self.zs, self.half)], order=1, mode='nearest')

def solid(p, cone, seed):
    """콘의 자리에서 잰 거리. z가 몸통의 축이고 0이 바닥"""
    x, y, z = p; rho = np.hypot(x, y); r = cone.radius(z)
    body = np.maximum(rho - r, np.maximum(z - 1, -z))
    collar = np.maximum(rho - cone.collar + np.maximum(0, z - .06) * .8, np.maximum(z - .085, -z))
    bend = .03 * noise(x, y, .3, seed) * np.clip((rho - .17) / .15, 0, 1)  # 조금 휜 밑판
    qx, qy, qz = np.abs(x) - cone.side + ROUND, np.abs(y) - cone.side + ROUND, np.abs(z - bend - THICK / 2) - THICK / 2
    flat = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - ROUND + .022 * np.maximum(0, noise(x, y, .075, seed + 1) + .1)  # 닳고 뜯긴 가장자리
    return np.maximum(np.minimum(np.minimum(body, collar), np.maximum(flat, qz)), (r - WALL) - rho) * .7

def view(job):
    path, index = job; a, seed = np.radians(ANGLES[index]), 100 + 10 * index
    cone = Cone(path, 0 if index > 3 else 1); lean = np.arcsin(cone.side - cone.radius(1)); scale = cone.size
    # 세상: x 오른쪽, y 위, z 보는 사람 쪽. 꼭대기는 뒤로 가며 내려간다
    axis = np.array([np.sin(a) * np.cos(lean), -np.sin(lean), -np.cos(a) * np.cos(lean)])
    flat = np.array([np.cos(a), 0, np.sin(a)]); up = np.cross(axis, flat)
    frame = np.stack([flat, up, axis])
    right, top, back = np.array([1, 0, 0]), np.array([0, np.cos(RISE), -np.sin(RISE)]), np.array([0, np.sin(RISE), np.cos(RISE)])
    light = frame @ (right * LIGHT[0] + top * LIGHT[1] + back * LIGHT[2])
    n = int(scale * 1.5); u, v = np.meshgrid((np.arange(n) + .5) / scale - .75, .75 - (np.arange(n) + .5) / scale)
    mid = axis * .42
    eye = [frame[i] @ (mid + back * 1.5) + u * (frame[i] @ right) + v * (frame[i] @ top) for i in range(3)]
    ray = -(frame @ back); far_of = lambda p: solid(p, cone, seed)
    def march(start, way, steps, far):
        t = np.zeros(start[0].shape); alive = np.ones(t.shape, bool); hit = np.zeros(t.shape, bool)
        for _ in range(steps):
            at = np.nonzero(alive)
            if not at[0].size: break
            d = far_of([s[at] + t[at] * w for s, w in zip(start, way)])
            hit[at] = d < 6e-4; t[at] += np.maximum(d, 3e-4); alive[at] = (d >= 6e-4) & (t[at] < far)
        return t, hit
    t, hit = march(eye, ray, 340, 3)
    p = [(e + t * w)[hit] for e, w in zip(eye, ray)]
    e = 1.5e-3
    normal = np.stack([far_of([p[j] + e * (i == j) for j in range(3)]) - far_of([p[j] - e * (i == j) for j in range(3)]) for i in range(3)])
    normal /= np.linalg.norm(normal, axis=0) + 1e-9
    _, dark = march([(q + m * .004)[None] for q, m in zip(p, normal)], light, 90, 1.2)
    lit = .1 + .34 * np.maximum(0, normal.T @ -ray) + .62 * np.maximum(0, light @ normal) * ~dark[0]
    x, y, z = p; rho = np.hypot(x, y); inside = rho < cone.radius(z) - WALL * .5
    # 몸통: 사진에 찍힌 면이 보는 사람 쪽을 향한다. 사진의 명암이 이미 있어 빛은 조금만 더한다
    phi = np.arctan2(y, x) - np.arctan2(-ray[1], -ray[0])
    surface = cone.photo(z, np.sin(phi))
    body = np.where(surface > .745, surface, np.clip(surface * np.clip(.55 + 1.0 * lit, .6, 1.45), 0, .7))
    # 몸통의 흙때: 길이를 따라 번진 얼룩. 어두운 몸통에서는 마른 흙이 조금 밝고, 흰 띠에서는 어둡다
    around = (phi + np.pi) % (2 * np.pi) * .17  # 이음매는 보이지 않는 뒤쪽에 온다
    mud = .7 * noise(z * .6, around, .07, seed + 5) + .45 * noise(z, around, .035, seed + 6) + .2 * noise(z, around, .017, seed + 7)
    mud = np.clip((mud - .12) * 4, 0, 1)
    body = np.where(surface > .745, np.where(mud > .8, .2, body), np.minimum(body + mud * (.08 + .22 * lit), .62))
    body = body * (1 - .8 * np.clip((.6 * noise(z, around, .09, seed + 8) + .4 * noise(z, around, .04, seed + 9) - .2) * 5, 0, 1) * (surface <= .745))
    # 밑판과 턱: 서 있는 콘의 밑판만큼 어둡게 두고 흙때를 묻힌다. 밝은 흠집은 넣지 않는다
    dirt = .6 * noise(x, y, .13, seed + 2) + .45 * noise(x, y, .045, seed + 3) + .25 * noise(x, y, .02, seed + 4)
    dirt = dirt - .5 * np.clip((cone.radius(0) + .05 - rho) / .03, 0, 1)  # 구멍이 보이게 둘레는 비운다
    plate = np.clip(.1 + .5 * lit, 0, .66) * (1 - .9 * np.clip((dirt - .1) * 4, 0, 1))
    gray = np.where((z > .09) & (rho < cone.radius(z) + .01), body, plate)
    gray = np.where(inside, 0, gray)
    g, al = np.zeros(hit.shape), hit.astype(float); g[hit] = gray
    ys, xs = np.nonzero(hit); box = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    return Image.merge('LA', [Image.fromarray((c * 255).round().astype(np.uint8)) for c in (g, al)]).crop(tuple(map(int, box)))

if __name__ == '__main__':
    with Pool(4) as pool: parts = pool.map(view, [(sys.argv[1], i) for i in range(len(ANGLES))], chunksize=1)
    out, x, rows = Image.new('LA', (sum(p.width + 2 for p in parts), max(p.height for p in parts))), 0, []
    for p in parts: out.paste(p, (x, 0)); rows.append([x, p.width, p.height]); x += p.width + 2
    out.convert('RGBA').save(sys.argv[2], lossless=True)
    print('FALLEN [왼쪽, 너비, 높이]', rows)
