"""골절과 콘의 배경 사진을 정사각형 회색 그림으로 만든다.

    python3 scene.py <도로> <골목> <편의점> <복도> <엘리베이터> <침대> <오토바이> <횡단보도> <밤 골목> <어두운 복도> <소화기> ../../src/assets/street

수평과 수직을 바로잡고, 상표와 전화번호와 사람을 지우고, 점으로 찍어도 물건이 보이게 둘레와의 밝기 차이를 키운다. 점무늬는 게임이 찍는다. 찍은 사진은 저장소에 없다.
좌표는 모두 사진의 너비를 2000으로 보고 적었다.
"""
import sys
import cv2
import numpy as np
from PIL import Image, ImageOps
SIZE = 720
# 지우는 방법. flat: 그 자리의 흔한 색으로 칠한다. blur: 덩어리만 남기고 뭉갠다. fill: 둘레의 색으로 메운다. neon: 네온의 번짐을 뺀다
SCENES = {
    # punch는 둘레와의 밝기 차이를 키우는 세기다
    # 자를 자리 [왼쪽, 위, 한 변], 가로선의 기울기(도), 세로선이 x에서 기운 정도 (x0에서 0, 100픽셀마다 k)
    'road': dict(crop=(168, 0, 1250), level=.9, lean=(690, -.0021), tone=(6, 92), hide=[
        ('flat', 172, 440, 605, 532), ('flat', 600, 446, 664, 532), ('flat', 168, 556, 268, 594), ('flat', 262, 562, 572, 588), ('fill', 408, 584, 454, 616),
        ('flat', 1000, 517, 1254, 547), ('flat', 1284, 494, 1394, 564), ('flat', 940, 584, 1440, 604), ('blur', 985, 604, 1100, 724), ('fill', 1152, 608, 1186, 642),
        ('blur', 1220, 634, 1360, 740), ('blur', 1386, 660, 1440, 730), ('blur', 1056, 332, 1154, 378)]),
    'alley': dict(crop=(104, 0, 1300), level=.1, lean=(1000, -.0055), tone=(4, 90), hide=[
        ('flat', 283, 432, 525, 490), ('flat', 412, 497, 564, 696), ('flat', 292, 696, 578, 778), ('blur', 562, 494, 646, 630),
        ('flat', 822, 222, 858, 456), ('flat', 826, 134, 850, 220), ('flat', 872, 12, 956, 118), ('flat', 868, 204, 924, 470), ('flat', 976, 268, 1130, 357), ('flat', 1008, 76, 1048, 116),
        ('blur', 1200, 195, 1248, 390), ('blur', 1146, 330, 1182, 428), ('flat', 1142, 456, 1216, 492), ('flat', 1144, 652, 1216, 774), ('flat', 1128, 490, 1141, 800),
        ('flat', 832, 484, 852, 562), ('flat', 854, 478, 884, 556), ('blur', 836, 614, 872, 692), ('fill', 738, 628, 782, 708), ('flat', 1080, 0, 1206, 64), ('flat', 388, 360, 428, 392)]),
    'store': dict(crop=(172, 0, 1496), level=0, lean=(1020, -.0035), tone=(4, 97), hide=[
        ('can', 0, 0, 462, 905), ('can', 534, 0, 1034, 905), ('can', 1086, 0, 1572, 905), ('can', 1730, 0, 2000, 830), ('blur', 538, 18, 884, 78), ('blur', 1086, 842, 1572, 900)]),
    'hall': dict(crop=(415, 0, 1500), level=0, lean=(1700, -.0039), tone=(3, 92), hide=[
        ('flat', 788, 286, 822, 378), ('blur', 1764, 758, 1812, 812)]),
    'lift': dict(crop=(245, 0, 1500), level=-.35, lean=(1040, -.0065), tone=(4, 96), hide=[
        ('flat', 748, 6, 875, 178), ('flat', 903, 6, 1025, 180), ('flat', 1055, 6, 1178, 181), ('blur', 1540, 278, 1560, 316)]),
    'bed': dict(crop=(325, 0, 1440), level=0, lean=(1000, 0), tone=(4, 97), punch=(1.8, 1.2), hide=[('fill', 0, 0, 380, 70), ('blur', 1664, 384, 1700, 432)]),
    # 밤에 찍은 셋. 하늘은 어두운 채로 두고 가로등이 비친 바닥을 밝게 잡는다
    'bikes': dict(crop=(200, 0, 1494), level=0, lean=(1304, -.0043), tone=(12, 97), punch=(1.5, .9), gamma=.7, hide=[('neon', 200, 0, 420, 190),
        ('blur', 896, 612, 950, 658), ('blur', 1240, 752, 1326, 796), ('blur', 160, 620, 212, 648)]),
    'cross': dict(crop=(30, 0, 1496), level=0, lean=(797, -.006), tone=(12, 97), punch=(1.5, .9), gamma=.64, hide=[
        ('blur', 304, 400, 332, 434)]),
    'parked': dict(crop=(330, 0, 1496), level=0, lean=(1000, 0), tone=(12, 97), punch=(1.5, .9), gamma=.7, hide=[
        ('flat', 1080, 640, 1138, 664), ('blur', 1098, 598, 1122, 620), ('blur', 1054, 596, 1092, 618), ('blur', 1672, 604, 1728, 658), ('blur', 1462, 536, 1480, 580)]),
    # 화분이 하나인 판에 쓰는 복도 둘. 복도의 한가운데가 그림의 한가운데에 온다
    'passage': dict(crop=(150, 370, 1800), level=0, lean=(1000, 0), tone=(4, 97), punch=(1.5, .5), gamma=.7, hide=[]),
    'corner': dict(crop=(205, 0, 1500), level=0, lean=(1000, 0), tone=(4, 96), hide=[('flat', 152, 342, 246, 412), ('flat', 1480, 1112, 1506, 1206)]),
}

def hide(img, how, x0, y0, x1, y1, s):
    x0, y0, x1, y1 = (max(0, round(v * s)) for v in (x0, y0, x1, y1)); part = img[y0:y1, x0:x1]
    grain = np.random.default_rng(x0).normal(0, 3, part.shape[:2])[..., None]
    if how == 'flat':  # 줄마다의 흔한 색. 간판의 위아래 명암은 남는다
        rows = np.median(part, axis=1, keepdims=True).astype(np.float32); rows = cv2.GaussianBlur(rows, (1, 31), 0).reshape(-1, 1, 3) * .3 + np.median(part, axis=(0, 1)) * .7
        img[y0:y1, x0:x1] = np.clip(rows + grain, 0, 255)
    elif how == 'blur': img[y0:y1, x0:x1] = np.clip(cv2.medianBlur(cv2.medianBlur(part, 45), 31) + grain, 0, 255)
    elif how == 'neon': img[y0:y1, x0:x1] = part[..., 1:2]  # 붉은 번짐을 빼고 빛나는 관만 남긴다
    elif how == 'can': img[y0:y1, x0:x1] = cv2.medianBlur(cv2.medianBlur(part, 13), 9)
    else:
        mask = np.zeros(img.shape[:2], np.uint8); mask[y0:y1, x0:x1] = 255; img[:] = cv2.inpaint(img, mask, 5, cv2.INPAINT_TELEA)

def scene(path, crop, level, lean, tone, hide, punch=(.9, .8), gamma=1):
    img = np.asarray(ImageOps.exif_transpose(Image.open(path)).convert('RGB')).copy(); s = img.shape[1] / 2000
    for job in hide: globals()['hide'](img, *job, s)
    left, top, side = crop; v, u = np.mgrid[0:SIZE * 2, 0:SIZE * 2].astype(np.float32) * (side / SIZE / 2); x, y = u + left, v + top
    sy = y + np.tan(np.radians(level)) * (x - left - side / 2); sx = x + (x - lean[0]) / 100 * lean[1] * (y - side / 2)
    out = cv2.remap(img, (sx * s).astype(np.float32), (sy * s).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    gray = cv2.resize(cv2.cvtColor(out, cv2.COLOR_RGB2GRAY), (SIZE, SIZE), interpolation=cv2.INTER_AREA).astype(np.float32)
    lo, hi = np.percentile(gray, tone); gray = np.clip((gray - lo) / (hi - lo), 0, 1) ** gamma
    near = gray - cv2.GaussianBlur(gray, (0, 0), 9); fine = gray - cv2.GaussianBlur(gray, (0, 0), 2.5)
    return out, np.clip(gray + punch[0] * near + punch[1] * fine, 0, 1)

if __name__ == '__main__':
    for path, (name, spec) in zip(sys.argv[1:12], SCENES.items()):
        color, gray = scene(path, **spec); Image.fromarray((gray * 255).astype(np.uint8)).save(f'{sys.argv[12]}/scene-{name}.webp', quality=88, method=6)
        if len(sys.argv) > 13: Image.fromarray(color).save(f'{sys.argv[13]}/scene-{name}.png')
