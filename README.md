![budget-pick](public/thumbnail.png)

# 백만원 게임 (budget-pick)

**"100만원 주면 뭐 살래?"** — 차, 집, 연봉, 이상형까지 전부 가격이 붙어 있는 예산 배분 게임. 다 사기엔 돈이 모자라니, 뭘 포기할지 골라 보세요.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)

### 🔗 라이브 데모: https://brag.io.kr/apps/budget-pick/

## 주요 기능

- 💸 **예산 띠지** — 남은 돈과 지폐 10장 게이지가 화면 위에 늘 붙어 있어요. 고를 때마다 지폐가 한 장씩 빠집니다.
- 🏷️ **가격표 고르기** — 항목마다 등급별 가격표 중 하나, 또는 "안 삼(0원)". 예산을 넘는 가격표는 "N만원 모자람"으로 잠겨요. 이미 고른 걸 바꿔 사는 것도 자유.
- 🧾 **나의 100만원 조합** — 결과를 돈다발 띠지로 묶어 보여 주고, 텍스트+링크로 공유할 수 있어요.
- 📊 **남들은 뭘 샀나** — 항목별로 사람들이 고른 비율과 내 선택, 그리고 남들과 가장 다른 내 선택을 알려 줘요.
- ✍️ **직접 만들기** — BRAG 계정으로 제목·예산·항목(3~12)·선택지(2~5, 이모지+가격)를 정해 게임을 올리고 수정·삭제할 수 있어요. 밸런스 미리보기가 "전부 사면 예산의 몇 배"인지 알려 줍니다.
- 🔗 **공유 링크** — 게임 링크(`?t=번호`)와 결과 링크(`?t=번호&view=result&p=…`).

## 기술 스택

- React 19 + TypeScript + Vite 8, Tailwind CSS v4
- 데이터: BRAG 범용 앱 데이터 API (`/api/public/app-data/budget-pick/sets`) — 문서 + 카운터(`plays`, `pick:<항목>:<선택지>`)
- 로그인: brag.io.kr 계정 쿠키 공유 (same-origin), 라우팅은 쿼리 파라미터
- 서체: Song Myung(표제) + Spoqa Han Sans Neo(본문), 이모지: Twemoji (CC-BY 4.0)

## 로컬 실행

```bash
npm install && npm run dev:mock   # 목 API(시드 6종)로 실행
npm run dev                       # 로컬 brag 백엔드(48080)에 프록시
npm run build                     # /apps/budget-pick/ 서브패스 빌드
```

시드 게임 6종은 `seeds/sets.json` 에 있어요(목 모드에서 자동 로드).

## 스크린샷

![앱 스크린샷](docs/screenshot.png)
