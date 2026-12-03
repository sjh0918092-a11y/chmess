# Higher-Order Truths about Chmess — 데모

사이트: https://sjh0918092-a11y.github.io/chmess/

`main` 브랜치에 푸시하면 GitHub Actions가 빌드해서 GitHub Pages에 자동 배포합니다 (`.github/workflows/deploy.yml`).

- 진행 현황과 주요 결정: [docs/STATUS.md](docs/STATUS.md)
- 기획서 원문: [docs/plan-original.md](docs/plan-original.md)

```
npm install
npm run dev     # 개발 서버
npm run build   # dist/index.html 한 파일로 빌드 (itch 업로드용)
npm run solve   # 모든 레벨을 솔버로 풀어 정답·상태 수·결정적 첫수 출력
npm test        # 게임 규칙과 챕터 개방·완료 조건 검사
```

## 구조

| 경로 | 역할 |
|---|---|
| `src/core/types.ts` | 게임 계열 공통 인터페이스 `GameFamily` |
| `src/families/` | 게임 계열 구현과 등록소 (n목, 돌 줍기, 돌 던지기, 두 무더기, 따로따로, 열쇠와 구멍) |
| `src/solver/` | 범용 후퇴 분석, 큰 돌 무더기용 선형 계산, 최선 첫수 분석 |
| `src/ai/tenacious.ts` | 봇 수 선택 (필승은 최단 승리, 무승부·필패는 계속 진행하는 수 우선 균등 무작위) |
| `src/core/historyTree.ts` | 연구 모드 기록(트리), 반복 무승부 판정 |
| `src/levels/levels.ts` | 레벨 데이터: 계열 ID + 파라미터. 정답은 적지 않음 |
| `src/levels/progression.ts` | 관문·챕터별 개방과 완료 판정 |
| `src/content/ko/` | 한국어 이름·규칙·튜토리얼과 화면 문구 |
| `src/views/` | 판 화면. 격자형 계열은 `gridView` 재사용 |
| `src/ui/screens/` | 메인, 목차, 설정, 레벨 화면 |
| `src/store/progress.ts` | 진행 저장 (localStorage) |

클리어 화면에는 결과·별·다음 레벨 이동을 표시합니다. 해설과 원리 카드 UI는 없습니다. 기존 `explanations.json`과 `principles.json` 원문은 소스에만 보관하며 앱 빌드에는 포함하지 않습니다.

## 레벨 추가

1. 기존 계열이면 `levels.ts`에 `{ id, number, chapter, family, params }` 한 줄 추가
2. `content/ko/levels.ts`에 이름·규칙 추가
3. `npm run solve`로 정답과 상태 수 확인

## 챕터 추가

1. `levels.ts`의 `chapters`에 ID와 `unlockAfter`(관문 레벨 ID) 추가
2. 입문에 관문 레벨 추가. `unlockAfter: 'tictactoe'`로 다른 입문 문제와 독립적으로 개방 가능
3. 챕터의 레벨과 한국어 이름·규칙 추가. 번호는 장 안의 순서로 표시
4. `npm test`, `npm run solve`, `npm run build`로 확인

## 계열 추가

1. `src/families/<이름>.ts`에서 `GameFamily` 구현
2. `families/registry.ts`, `views/registry.ts`에 등록 (격자형이면 `createGridView` 재사용)

## N/P 국면 챕터

입문의 돌 줍기를 클리어하면 열립니다. 돌 줍기 2 → 아주 많은 돌 줍기 → 열쇠와 구멍 순서입니다.
기존 돌 줍기 2의 ID를 유지하므로 클리어·별 기록과 주소가 이어집니다.

- 아주 많은 돌 줍기: 돌 30,000개, 한 번에 1~5,000개. 숫자·백스페이스 키패드로 조작하며 판에는 묶음 그림과 정확한 잔여 개수를 표시합니다.
- 열쇠와 구멍: 5×5 판의 공유 열쇠를 오른쪽·위쪽·오른쪽 위 대각선으로 한 칸씩 옮겨 종점에 넣습니다.
- 큰 돌 무더기는 착수 그래프 전체를 만들지 않고 잔여 개수 순서로 계산합니다. 규칙에서 실행 시 계산하며 정답 상수나 해설은 추가하지 않습니다.

## 보조 계산기

`LevelDef.calculator`를 `true`로 지정하면 해당 레벨에 공용 계산기가 항상 표시됩니다.
현재는 아주 많은 돌 줍기에만 사용합니다. 화면 구성은 `src/ui/calculator.ts`, 계산 상태는 `src/core/calculator.ts`에 분리되어 있습니다.
정수 입력 버튼, 사칙연산, 초기화와 한 자리 삭제를 제공하며, 나눗셈의 소수 결과도 표시합니다.
