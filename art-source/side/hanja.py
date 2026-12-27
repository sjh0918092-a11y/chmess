"""선공·후공 원판에 얹을 한자 先, 後를 명조 글꼴에서 딴다. 글자의 모양을 알파에 담는다.

    python3 hanja.py 先.woff2 後.woff2 ../../src/assets/side/word-first.webp ../../src/assets/side/word-second.webp

글꼴은 @fontsource 패키지의 woff2 조각을 그대로 받는다(fonttools, brotli 필요). 두 글자는 같은 배율로 두고, 획이 놓인 자리의 가운데에 맞춘다.
"""
import io
import sys
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

HEIGHT = 160  # 게임에서 가장 큰 글씨의 두 배쯤
SCALE = 4

cuts = []
for path, char in zip(sys.argv[1:3], '先後'):
    font = TTFont(path)
    assert ord(char) in font.getBestCmap(), f'{path}에 {char}가 없다'
    font.flavor = None
    data = io.BytesIO()
    font.save(data)
    data.seek(0)
    sheet = Image.new('L', (HEIGHT * SCALE * 2,) * 2)
    ImageDraw.Draw(sheet).text((HEIGHT * SCALE // 2,) * 2, char, 255, ImageFont.truetype(data, HEIGHT * SCALE))
    cuts.append(sheet.crop(sheet.getbbox()))
tall = max(c.height for c in cuts)
for cut, path in zip(cuts, sys.argv[3:5]):
    word = Image.new('L', (cut.width, tall))
    word.paste(cut, (0, (tall - cut.height) // 2))
    word = word.resize((round(cut.width * HEIGHT / tall), HEIGHT), Image.LANCZOS)
    out = np.zeros((HEIGHT, word.width, 4), np.uint8)
    out[..., 3] = np.asarray(word)
    Image.fromarray(out).save(path, lossless=True, exact=True, method=6)
    print(path, word.size)
