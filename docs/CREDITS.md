# 외부 소재 출처

게임에 쓰는 외부 소재의 출처와 라이선스를 적는다. 아래 "표시 문구"는 게임을 배포할 때 이용자가 볼 수 있는 곳(크레딧 화면, 스토어 설명 등)에도 넣어야 한다.

## Skeleton (해골 3D 모델)

- 제작자: Diego Luján García ([@diegoluga](https://sketchfab.com/diegoluga))
- 원본: https://sketchfab.com/3d-models/skeleton-4de7b96a351a4a35b1b6e5415277ff07
- 라이선스: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (상업적 이용·수정 가능, 출처와 변경 사항 표시 필요)
- 변경: 손, 두개골, 아래턱, 치아, 손·발뼈, 등뼈를 나눠 렌더링해 1비트 픽셀 아트로 변환(두개골 조각은 `src/assets/skull-parts/`, 골절의 뼈는 `src/assets/bones/`, 나누기의 등뼈는 `src/assets/spine/`). 발치 화면의 해골은 투명한 스텐실과 스프레이 도색 질감으로 표시.
- 게임 안 표시: 설정 → 소재 출처

표시 문구:

```
"Skeleton" by Diego Luján García
https://sketchfab.com/3d-models/skeleton-4de7b96a351a4a35b1b6e5415277ff07
Licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
Modified: hand, skull, jaw, teeth, hand/foot bones and thoracic vertebrae rendered separately and converted to 1-bit pixel art; skull adapted to a spray-painted stencil
```

## 도쿄 스카이라인 (엔딩의 창밖 사진)

- 제작자: Ryo Yoshitake (Unsplash)
- 원본: https://unsplash.com/photos/cnIK3nLZ0Sg
- 라이선스: [Unsplash License](https://unsplash.com/license) (상업적 이용·수정 가능, 출처 표시는 선택)
- 변경: 일부를 잘라 창틀 안에 합성하고 색과 밝기를 조절해 점무늬로 표시(`src/assets/ending/morning*.webp`)
- 게임 안 표시: 없음. 필수는 아니며, 엔딩을 켤 때 설정 → 소재 출처에 넣으면 엔딩 내용이 미리 드러나므로 엔딩 크레딧에 넣을 예정([구상안](ENDING.md)).

## Noto Serif KR (선공·후공 원판의 한자)

- 제작자: Google, Adobe
- 원본: https://fonts.google.com/noto/specimen/Noto+Serif+KR
- 라이선스: [SIL Open Font License 1.1](https://openfontlicense.org/) (상업적 이용 가능. 글꼴로 만든 그림에는 출처 표시 의무가 없음)
- 변경: 굵은체(700)의 先, 後 두 글자만 그림으로 떠서 점무늬로 표시(`src/assets/side/word-first.webp`, `word-second.webp`). 글꼴 파일은 게임에 넣지 않음
- 게임 안 표시: 없음

## Kodus Pixel (제목과 숫자의 글꼴)

- 제작자: Kodus (https://kodus.io)
- 라이선스: [SIL Open Font License 1.1](https://openfontlicense.org/) (상업적 이용·수정 가능. 고친 글꼴은 같은 라이선스를 따르고, 예약된 이름 "Kodus Pixel"을 쓸 수 없음)
- 변경: 원본(`KodusPixel-Regular.woff2`)은 그대로 쓰고, 본문 크기의 숫자 열 글자만 갈무리11의 격자에 맞춰 다시 찍어 `ChmessNumerals.woff2`(글꼴 이름 Chmess Numerals)로 따로 둠. 만드는 스크립트는 `art-source/fonts/numerals.py`
- 게임 안 표시: 없음

## X11 Century (숫자와 영문의 24px 글꼴)

- 제작자: Adobe Systems Incorporated, Digital Equipment Corporation. X11의 비트맵 글꼴 New Century Schoolbook Medium 12px(`font-adobe-75dpi`)
- 원본: https://xorg.freedesktop.org/releases/individual/font/ (우분투의 `xfonts-75dpi`에서 받은 `art-source/fonts/ncenR12.pcf.gz`)
- 라이선스: 저작권과 허가 문구를 함께 두면 자유롭게 쓰고 고치고 팔 수 있음. 두 회사의 이름을 홍보에 쓸 수 없음. 전문은 `src/assets/fonts/X11Century-LICENSE.txt`이고 빌드한 HTML에도 들어감
- 변경: 모양은 그대로 두고 점만 웹 글꼴로 옮김. 만드는 스크립트는 `art-source/fonts/century.py`
