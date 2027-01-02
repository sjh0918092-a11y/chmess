"""물건 칸의 쇠 상자를 녹슨 철골("위험 고압가스") 사진에서 딴다.

    python3 crate.py 철골.jpg ../../src/assets/side/crate.webp

위쪽 턱은 철골의 왼쪽 끝에서 오른쪽 끝까지를 통째로 줄인 것이고, 그 아래는 글자 오른쪽의 녹 구멍이 난 자리다.
둘은 철골 앞판의 윗모서리에서 잇는다. 턱은 굴곡이 보이도록 세로로 조금 늘렸다(비율대로면 15점, 여기서는 19점).
붉은 칠과 녹은 밝기가 비슷해 대비를 키우고 밝기를 맞췄다. 사용자가 시안에서 골랐다. 좌우는 사진 그대로다.
"""
import sys
import numpy as np
from PIL import Image, ImageOps
W, H, LIP, N = 190, 143, 19, 4  # 상자의 크기와 턱의 높이(점). 점 하나에 사진 네 칸
img = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('L')
k = img.width / 2000  # 아래 자리는 너비를 2000으로 놓고 잰 것이다
def cut(x0, top0, low0, x1, top1, low1, rows):
    big = img.transform((W*N*4, rows*N*4), Image.QUAD, [v*k for v in (x0, top0, x0, low0, x1, low1, x1, top1)], Image.BICUBIC)
    return np.asarray(big.resize((W*N, rows*N), Image.BOX), float) / 255
def boost(g, gain, mid): return np.clip(mid + gain * (g - np.median(g)), .02, .95)
lip = boost(cut(16, 387, 543, 1992, 409, 551, LIP), 2.6, .34)
rows = H - LIP; tall = rows * 222 / W
face = boost(cut(1774, 551, 551 + tall, 1996, 552, 552 + tall, rows), 4.4, .40)
Image.fromarray((np.vstack([lip, face]) * 255).astype(np.uint8)).save(sys.argv[2], lossless=True)
