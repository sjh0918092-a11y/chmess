# Higher-Order Truths about Chmess — 데모

사이트: https://sjh0918092-a11y.github.io/chmess/

`main` 브랜치에 푸시하면 GitHub Actions가 빌드해서 GitHub Pages에 자동 배포합니다 (`.github/workflows/deploy.yml`).

- 현재 구현·레벨 구성·주요 결정: [docs/STATUS.md](docs/STATUS.md)
- 초기 아이디어 보관본: [docs/plan-original.md](docs/plan-original.md) (현재 사양과 다른 부분은 문서 첫머리에 안내)

현재는 입문 3개, 대칭 3개, N/P 국면 5개, 불변량 1개로 총 12개 레벨을 제공합니다 (돌 주워서 던지기는 중반에 넣으려고, 틱-택틱-토는 무승부 규칙을 정할 때까지 숨김). 규칙 확인 → 연구(혼자 두기·라플라스와 연습 대국) → 정답 선택(선공 필승 / 후공 필승) → 라플라스를 상대로 증명 → 클리어 순서입니다. 증명은 고른 진영으로 1승하면 됩니다. 보이는 레벨은 모두 어느 한쪽의 필승이며, 테스트로 검사합니다.

화면은 녹색 LCD·픽셀 스타일이며 Galmuri11·Kodus Pixel 폰트를 빌드에 포함합니다. 프롤로그는 640×360 가상 화면을 정수배로 확대해 화면 크기와 상관없이 같은 배치로 보입니다. PC에서는 규칙·판·수순을 세 열로 배치하고, 전체화면을 지원하는 브라우저에는 전체화면 버튼을 제공합니다.

```
npm install
npm run dev     # 개발 서버
npm run build   # dist/index.html 한 파일로 빌드 (itch 업로드용)
npm run solve   # 모든 레벨을 솔버로 풀어 정답·상태 수·결정적 첫수 출력
npm test        # 규칙·봇·기록·진행·계산기 및 모든 레벨의 솔버 상태 수 한도 검사
```

## 구조

| 경로 | 역할 |
|---|---|
| `src/core/types.ts` | 게임 계열 공통 인터페이스 `GameFamily` |
| `src/families/` | 게임 계열 구현과 등록소 (n목, 돌 줍기, 돌 던지기, 두 무더기, 따로따로, 열쇠와 구멍, 독이 든 초콜릿, 초콜릿 쪼개기) |
| `src/solver/` | 범용 후퇴 분석, 큰 돌 무더기용 선형 계산, 최선 첫수 분석 |
| `src/ai/tenacious.ts` | 라플라스 수 선택 (필승은 최단 승리, 무승부·필패는 계속 진행하는 수 우선 균등 무작위, 필패에서는 상대가 바로 이기는 수를 대안이 있으면 뺌) |
| `src/core/historyTree.ts` | 연구 모드 기록(트리), 기보 변환, 반복 무승부 판정 |
| `src/levels/levels.ts` | 레벨 데이터: 계열 ID + 파라미터. 정답은 적지 않음 |
| `src/levels/progression.ts` | 관문·챕터별 개방과 완료 판정 |
| `src/content/ko/` | 한국어 이름·규칙·프롤로그와 화면 문구 |
| `src/views/` | 판 화면. 격자형 계열은 `gridView` 재사용 |
| `src/ui/screens/` | 메인, 목차, 설정, 레벨 화면 |
| `src/ui/sfx.ts` | 효과음 (돌을 놓거나 말을 옮길 때 `place`, 덜어 내는 계열은 없음. 열쇠가 구멍에 들어갈 때 `key`, 버튼 누를 때 `click`, 도전 결과 카드 `result`). AudioContext는 `src/ui/audio.ts`에서 음악과 공유 |
| `src/ui/music.ts` | 음악: 메인 8마디와 게임 8·14마디 루프를 한 박자 틀에서 돌리며 메인↔게임 크로스페이드, 도전·연습 대국 중 추가 층 |
| `src/ui/fullscreen.ts` | 화면 전환과 독립적으로 유지되는 PC 전체화면 조작부 |
| `src/store/progress.ts` | 진행 저장 (localStorage) |
| `src/store/records.ts` | 혼자 두기 기보 저장 (레벨별 10칸, localStorage) |
| `src/ui/historyTreeView.ts` | 혼자 두기 수순 트리 표시 |
| `tests/solverBudget.test.ts` | 모든 등록 레벨의 솔버 상태 수가 500,000 이하인지 검사 |

클리어 화면에는 결과·영혼 변화·다음 레벨 이동을 표시합니다. 해설과 원리 카드 UI는 없습니다. 기존 `explanations.json`과 `principles.json` 원문은 소스에만 보관하며 앱 빌드에는 포함하지 않습니다.

## 레벨 추가

1. 기존 계열이면 `levels.ts`에 `{ id, number, chapter, family, params }` 한 줄 추가
2. `content/ko/levels.ts`에 이름·규칙 추가
3. `npm run solve`로 정답과 상태 수 확인
4. `npm test`, `npm run build`로 회귀 검사와 빌드 확인

각 레벨의 솔버 상태 수는 500,000 이하로 유지합니다. 이 한도는 테스트로 검사하며 실행 중 탐색을 중단하는 제한은 아닙니다. 현재 레벨별 상태 수는 [진행 현황](docs/STATUS.md#현재-레벨과-계산-규모)에 정리되어 있습니다. GitHub Pages 배포 워크플로는 빌드만 실행하므로 테스트는 별도로 실행해야 합니다.

`spacing`(따로따로)은 32비트 점유 마스크를 유지하며 `rows * cols > 32`이면 `init`에서 이유를 적은 오류를 냅니다. 정확히 32칸인 판은 마지막 비트가 음수여도 키가 구분됩니다. 이는 키 표현의 한도이며, 32칸 이하라고 계산 시간·메모리가 보장되지는 않습니다. 현재 따로따로 레벨은 4×6, 4×5 빈 판이며, `spacing-4x4`·`spacing-3x3` ID는 실제 판 크기와 달라도 진행 기록과 주소 호환을 위해 유지합니다.

## 챕터 추가

1. `levels.ts`의 `chapters`에 ID와 `unlockAfter`(관문 레벨 ID) 추가
2. 입문에 관문 레벨 추가. 레벨에 `unlockAfter: '<레벨 ID>'`를 주면 장 안의 앞 레벨 대신 그 레벨을 깼을 때 열림
3. 챕터의 레벨과 한국어 이름·규칙 추가. 번호는 장 안의 순서로 표시
4. `npm test`, `npm run solve`, `npm run build`로 확인

## 불변량 챕터

입문의 초콜릿 쪼개기를 클리어하면 열립니다. 첫 문제는 아주 큰 초콜릿 쪼개기(15×15)입니다. 기존 ID `chocobreak-30x30`을 유지하므로 클리어 기록과 주소가 이어집니다.

## 계열 추가

1. `src/families/<이름>.ts`에서 `GameFamily` 구현
2. `families/registry.ts`, `views/registry.ts`에 등록 (격자형이면 `createGridView` 재사용)

## N/P 국면 챕터

입문의 돌 줍기를 클리어하면 열립니다. 돌 줍기 2 → 아주 많은 돌 줍기 → 열쇠와 구멍 → 열쇠와 구멍 2 → 독이 든 초콜릿 순서입니다.
기존 돌 줍기 2의 ID를 유지하므로 클리어 기록과 주소가 이어집니다.

- 아주 많은 돌 줍기: 돌 30,000개, 한 번에 1~5,000개. 숫자·백스페이스 키패드로 조작하며 판에는 묶음 그림과 정확한 잔여 개수를 표시합니다.
- 열쇠와 구멍: 5×5 판의 공유 열쇠를 오른쪽·위쪽·오른쪽 위 대각선으로 한 칸씩 옮겨 종점에 넣습니다.
- 열쇠와 구멍 2: 4×4 판에서 여덟 방향으로 한 칸씩 옮기되 지나온 칸으로는 못 가고, 옮긴 뒤에도 지나오지 않은 칸으로 종점까지 가는 길이 남아 있어야 합니다(`keyhole` 계열의 `omni` 옵션).
- 큰 돌 무더기는 착수 그래프 전체를 만들지 않고 잔여 개수 순서로 계산합니다. 규칙에서 실행 시 계산하며 정답 상수나 해설은 추가하지 않습니다.

## 보조 계산기

`LevelDef.calculator`를 `true`로 지정하면 해당 레벨에 공용 계산기가 항상 표시됩니다.
현재는 아주 많은 돌 줍기에만 사용합니다. 화면 구성은 `src/ui/calculator.ts`, 계산 상태는 `src/core/calculator.ts`에 분리되어 있습니다.
정수 입력 버튼, 사칙연산, 초기화와 한 자리 삭제를 제공하며, 나눗셈의 소수 결과도 표시합니다.
