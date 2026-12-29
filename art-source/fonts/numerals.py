"""본문 크기의 명조 숫자(src/assets/fonts/ChmessNumerals.woff2)를 만든다.

제목 글꼴 Kodus Pixel은 20px 격자라 갈무리11의 12px 격자(24·36·48px)에 놓으면 흐려지거나 한글보다 작아진다.
그 숫자의 모양(두 점짜리 세로획, 얇은 가로획, 1과 4의 받침)을 갈무리11 숫자의 높이 11점에 맞춰 다시 찍었다.
Kodus Pixel은 SIL OFL 1.1이고 이름이 예약되어 있어 고친 글꼴은 다른 이름을 쓴다.

    pip install fonttools brotli
    python3 art-source/fonts/numerals.py
"""
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

OUT = Path(__file__).resolve().parents[2] / 'src/assets/fonts/ChmessNumerals.woff2'
DOT, EM, ADVANCE = 100, 1200, 800  # 갈무리11과 같은 격자, 같은 숫자 폭

ROWS = '''
..###.. ..##... ..####. .#####. ....##. ####### ...###. ####### ..###.. ..###..
.##.##. ####... .#...## #....## ...###. ##..... ..##..# #....## .##.##. .##.##.
##...## ..##... ##...## .....## ...###. ##..... .##.... #....## ##...## ##...##
##...## ..##... ##...## .....## ..#.##. ##..... ##..... ....##. ##...## ##...##
##...## ..##... .....## ....##. ..#.##. ##.###. ##.###. ....##. .##.##. ##...##
##...## ..##... ....##. ..###.. .#..##. ###..## ###..## ...##.. ..###.. ##..###
##...## ..##... ...##.. ....##. .#..##. .....## ##...## ...##.. .##.##. .###.##
##...## ..##... ..##... .....## #...##. .....## ##...## ..##... ##...## .....##
##...## ..##... .##.... ##...## ####### ##...## ##...## ..##... ##...## ....##.
.##.##. ..##... ##....# ##..##. ....##. ##..##. .##.##. ..##... .##.##. #..##..
..###.. ######. ####### .####.. ...#### .####.. ..###.. ..##... ..###.. .###...
'''.split()


def glyph(n):
    pen, rows = TTGlyphPen(None), ROWS[n::10]
    for y, row in enumerate(rows):
        x = 0
        while x < len(row):
            if row[x] == '.':
                x += 1
                continue
            end = x
            while end < len(row) and row[end] == '#':
                end += 1
            top, foot = (len(rows) - y) * DOT, (len(rows) - y - 1) * DOT
            pen.moveTo((x * DOT, foot)); pen.lineTo((x * DOT, top)); pen.lineTo((end * DOT, top)); pen.lineTo((end * DOT, foot)); pen.closePath()
            x = end
    return pen.glyph()


names = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
font = FontBuilder(EM, isTTF=True)
font.setupGlyphOrder(['.notdef', *names])
font.setupCharacterMap({0x30 + n: name for n, name in enumerate(names)})
font.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), **{name: glyph(n) for n, name in enumerate(names)}})
glyf = font.font['glyf']
font.setupHorizontalMetrics({name: (ADVANCE, getattr(glyf[name], 'xMin', 0)) for name in font.font.getGlyphOrder()})
# 줄 높이가 달라지지 않게 갈무리11과 같은 값을 쓴다
font.setupHorizontalHeader(ascent=1200, descent=-200, lineGap=200)
font.setupNameTable({
    'copyright': 'Digits redrawn after a font by Kodus (https://kodus.io), Copyright 2026 Kodus, with Reserved Font Name "Kodus Pixel".',
    'familyName': 'Chmess Numerals', 'styleName': 'Regular',
    'licenseDescription': 'This Font Software is licensed under the SIL Open Font License, Version 1.1.', 'licenseInfoURL': 'https://openfontlicense.org',
})
font.setupOS2(sTypoAscender=1200, sTypoDescender=-200, sTypoLineGap=200, usWinAscent=1200, usWinDescent=200)
font.setupPost()
font.font.flavor = 'woff2'
font.save(OUT)
print(OUT, OUT.stat().st_size)
