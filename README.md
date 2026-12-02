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
| `src/families/` | 게임 계열 구현과 등록소 (`nmok`: n목 + 끼워 잡기 옵션) |
| `src/solver/` | 범용 후퇴 분석 솔버와 최선 첫수 분석 |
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
