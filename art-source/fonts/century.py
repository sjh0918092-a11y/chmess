"""24px 명조(src/assets/fonts/X11Century.woff2)를 만든다.

X11의 비트맵 글꼴 New Century Schoolbook Medium 12px(ncenR12.pcf.gz, 우분투의 xfonts-75dpi 1:1.0.5)의 점을 그대로 옮긴다.
모양은 고치지 않는다. 12px 격자라 24px로 적으면 글자의 점이 게임의 점(2px)과 같다.

    pip install fonttools brotli pillow
    python3 art-source/fonts/century.py
"""
import gzip
import io
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'src/assets/fonts/X11Century.woff2'
DOT, EM = 100, 1200  # 갈무리11과 같은 격자
LEFT, BASE, W, H = 12, 24, 48, 40
CODES = [*range(0x20, 0x7f), *range(0xa1, 0xad), *range(0xae, 0x100), 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d]

source = ImageFont.truetype(io.BytesIO(gzip.open(HERE / 'ncenR12.pcf.gz').read()), 12)


def glyph(char):
    image = Image.new('1', (W, H))
    draw = ImageDraw.Draw(image)
    draw.fontmode = '1'
    draw.text((LEFT, BASE), char, font=source, fill=1, anchor='ls')
    dots, pen = image.load(), TTGlyphPen(None)
    for y in range(H):
        x = 0
        while x < W:
            if not dots[x, y]:
                x += 1
                continue
            end = x
            while end < W and dots[end, y]:
                end += 1
            left, right, top, foot = ((x - LEFT) * DOT, (end - LEFT) * DOT, (BASE - y) * DOT, (BASE - y - 1) * DOT)
            pen.moveTo((left, foot)); pen.lineTo((left, top)); pen.lineTo((right, top)); pen.lineTo((right, foot)); pen.closePath()
            x = end
    return pen.glyph()


names = {code: f'uni{code:04X}' for code in CODES}
font = FontBuilder(EM, isTTF=True)
font.setupGlyphOrder(['.notdef', *names.values()])
font.setupCharacterMap(names)
font.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), **{name: glyph(chr(code)) for code, name in names.items()}})
glyf = font.font['glyf']
widths = {'.notdef': 600, **{name: round(source.getlength(chr(code))) * DOT for code, name in names.items()}}
font.setupHorizontalMetrics({name: (width, getattr(glyf[name], 'xMin', 0)) for name, width in widths.items()})
# 줄 높이가 달라지지 않게 갈무리11과 같은 값을 쓴다
font.setupHorizontalHeader(ascent=1200, descent=-200, lineGap=200)
font.setupNameTable({
    'copyright': 'Copyright 1984-1989, 1994 Adobe Systems Incorporated. Copyright 1988, 1994 Digital Equipment Corporation.',
    'familyName': 'X11 Century', 'styleName': 'Regular',
})
font.setupOS2(sTypoAscender=1200, sTypoDescender=-200, sTypoLineGap=200, usWinAscent=1200, usWinDescent=300)
font.setupPost()
font.font.flavor = 'woff2'
font.save(OUT)
print(OUT, OUT.stat().st_size)
