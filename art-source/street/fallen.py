"""쓰러진 콘을 여러 각도에서 렌더해 회색으로 모은다.

    python3 fallen.py ../../src/assets/street/fallen.webp

비율과 띠의 자리는 서 있는 빨간 콘의 사진(street.py)에서 쟀다. 콘의 키가 1이고, 밑판의 모서리와 꼭대기가 바닥에 닿게 눕힌다.
원근 없이 조금 위에서 내려다보고, 빛은 오른쪽 위 앞에서 온다. 점무늬는 게임이 찍는다.
마지막에 찍는 숫자를 src/views/coneView.ts의 FALLEN에 적는다.
"""
import sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
UNIT = 554                      # 서 있는 콘의 시트와 같은 배율
SIDE, THICK, ROUND = .27, .03, .06  # 밑판의 반 변, 두께, 모서리
LOW, HIGH, WALL = .172, .038, .012  # 몸통의 아래와 위 반지름, 벽의 두께
LEAN = np.arcsin(SIDE - HIGH)   # 누운 몸통이 꼭대기 쪽으로 기운 각도
RISE = np.radians(16)           # 내려다보는 각도
# 바닥이 보는 사람 쪽에서 비켜 난 각도. 0이면 바닥이 정면이다. 음수면 꼭대기가 왼쪽, 양수면 오른쪽
ANGLES = [-20, -35, -50, -68, 20, 35, 50, 68]
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)
LIGHT = unit([.42, .55, .72])   # 화면의 오른쪽, 위, 앞

def solid(p):
    """콘의 자리에서 잰 거리. z가 몸통의 축이고 0이 바닥"""
    x, y, z = p; rho = np.hypot(x, y); r = LOW + (HIGH - LOW) * z
    body = np.maximum(rho - r, np.maximum(z - 1, -z))
    collar = np.maximum(rho - .2 + np.maximum(0, z - .055) * .8, np.maximum(z - .075, -z))
    qx, qy, qz = np.abs(x) - SIDE + ROUND, np.abs(y) - SIDE + ROUND, np.abs(z - THICK / 2) - THICK / 2
    flat = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - ROUND
    plate = np.maximum(flat, qz)
    return np.maximum(np.minimum(np.minimum(body, collar), plate), (r - WALL) - rho) * .8

def view(angle):
    a = np.radians(angle)
    # 세상: x 오른쪽, y 위, z 보는 사람 쪽. 꼭대기는 뒤로 가며 내려간다
    axis = np.array([np.sin(a) * np.cos(LEAN), -np.sin(LEAN), -np.cos(a) * np.cos(LEAN)])
    flat = np.array([np.cos(a), 0, np.sin(a)]); up = np.cross(axis, flat)
    frame = np.stack([flat, up, axis])
    right, top, back = np.array([1, 0, 0]), np.array([0, np.cos(RISE), -np.sin(RISE)]), np.array([0, np.sin(RISE), np.cos(RISE)])
    light = frame @ (right * LIGHT[0] + top * LIGHT[1] + back * LIGHT[2])
    n = int(UNIT * 1.5); u, v = np.meshgrid((np.arange(n) + .5) / UNIT - .75, .75 - (np.arange(n) + .5) / UNIT)
    mid = axis * .42
    eye = [frame[i] @ (mid + back * 1.5) + u * (frame[i] @ right) + v * (frame[i] @ top) for i in range(3)]
    ray = -(frame @ back)
    def march(start, way, steps, far):
        t = np.zeros(start[0].shape); alive = np.ones(t.shape, bool); hit = np.zeros(t.shape, bool)
        for _ in range(steps):
            at = np.nonzero(alive)
            if not at[0].size: break
            d = solid([s[at] + t[at] * w for s, w in zip(start, way)])
            hit[at] = d < 6e-4; t[at] += np.maximum(d, 3e-4); alive[at] = (d >= 6e-4) & (t[at] < far)
        return t, hit
    t, hit = march(eye, ray, 260, 3)
    p = [(e + t * w)[hit] for e, w in zip(eye, ray)]
    e = 8e-4
    normal = np.stack([solid([p[j] + e * (i == j) for j in range(3)]) - solid([p[j] - e * (i == j) for j in range(3)]) for i in range(3)])
    normal /= np.linalg.norm(normal, axis=0) + 1e-9
    _, dark = march([(q + m * .004)[None] for q, m in zip(p, normal)], light, 90, 1.2)
    open_ = np.clip(np.mean([solid([q + m * k for q, m in zip(p, normal)]) / (.8 * k) for k in (.03, .07, .13)], 0), 0, 1)
    lit = .1 + .28 * np.maximum(0, normal.T @ -ray) + .68 * np.maximum(0, light @ normal) * ~dark[0]  # 그늘진 바닥도 구멍과 갈라지게 앞에서 조금 채운다
    rho, z = np.hypot(p[0], p[1]), p[2]; r = LOW + (HIGH - LOW) * z
    skin = rho > r - WALL * .5
    band = skin & (((z > .52) & (z < .595)) | ((z > .79) & (z < .85)))
    inside = ~skin & (rho < LOW + .01)
    shade = lit * (.35 + .65 * open_)
    gray = np.where(band, .8 + .2 * np.clip(shade, 0, 1), np.clip(.04 + .68 * shade, 0, .7))  # .745부터는 게임이 흰 띠로 칠한다
    gray = np.where(inside, gray * .25, gray)
    g, al = np.zeros(hit.shape), hit.astype(float); g[hit] = gray
    ys, xs = np.nonzero(hit); box = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    one = Image.merge('LA', [Image.fromarray((c * 255).round().astype(np.uint8)) for c in (g, al)]).crop(box)
    return one

if __name__ == '__main__':
    with Pool(4) as pool: parts = pool.map(view, ANGLES)
    out, x, rows = Image.new('LA', (sum(p.width + 2 for p in parts), max(p.height for p in parts))), 0, []
    for p in parts: out.paste(p, (x, 0)); rows.append([x, p.width, p.height]); x += p.width + 2
    out.convert('RGBA').save(sys.argv[1], lossless=True)
    print('FALLEN [왼쪽, 너비, 높이]', rows)
