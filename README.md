# RFP Builder — 벤더 숏리스트 & RFP 생성기

GenRank.com 2027 개발 트랙 공모전 출품작 **1안** — GenRank.com API v2의 AI 추천 순위 데이터를 구매 담당자·소상공인의 실제 조달 워크플로에 쓰는 Next.js(App Router, TypeScript) MVP입니다.

**라이브 데모**: https://genrank-rfp-builder.vercel.app/ · **저장소**: https://github.com/dewynight/genrank-rfp-builder

> 데이터 출처: **Source: GenRank.com** — 순위, 점수, 질문, 인용 출처, 사이트 정보는 GenRank.com API v2 응답을 그대로 사용합니다. 앱이 순위 숫자를 지어내는 경로는 없습니다. API 키가 없으면 `API_KEY_MISSING` 안내 화면만 표시합니다.

## 무엇을 하는 앱인가

단순 순위 대시보드가 아니라, **요구조건을 선택하면 후보 3~5곳의 가중 비교 평가표와 실제 견적 요청용 RFP가 즉시 생성되는** 조달 문서 워크플로입니다.

1. **후보 선택** — GenRank.com 주간 순위 상위 50곳 중 3~5곳 선택(기본 상위 5곳). 순위·점수·전주 대비 변동은 이번 주 에디션 값 그대로입니다.
2. **요구조건·가중치** — 월 예산, 도입 규모(좌석), 도입 형태, 카테고리별 필수 기능 템플릿(직접 편집·추가 가능), 5개 평가 항목의 가중치.
3. **비교 평가표** — 후보별 예상 연간 비용, 기능별 확인 상태(확인됨/확인 필요/불가), 1~5점 평점, 메모를 입력하면 가중 종합점수가 즉시 계산됩니다. 가중치가 있는 모든 항목에 값이 들어간 후보만 종합 순위에 오릅니다(일부만 입력된 후보는 '부분 산정'으로 표시).
4. **RFP 문서** — 구매 개요, 평가 배점표, 후보 비교표, 필수 기능 체크리스트, 후보별 확인 요청 사항(미확인·불가 항목이 질문으로 자동 변환), 공통 제출 요청 항목, GenRank.com 등록 질문 기반 AI 노출 점검 질문.
   - **인쇄/PDF**: 브라우저 인쇄(`@page A4`, `@media print` 전용 레이아웃) → 'PDF로 저장'.
   - **CSV**: 평가표 CSV, RFP 체크리스트 CSV (UTF-8 BOM + CRLF, Excel 한글 호환, 쉼표·큰따옴표·줄바꿈 이스케이프, `=`·`+`·`-`·`@`로 시작하는 텍스트 셀의 수식 주입 방어).
5. **브랜드 실사 프로필 `/b/[id]`** — 4주 순위 추이(방법론 주 버전 변경 구간 표시), 함께 언급된 브랜드, 인용 출처, 등록 질문별 위치, 사이트의 검색·AI 크롤러 허용 상태(`entity.site.reading.crawlers`), 링크 분석, 답변에 인용된 페이지. "이 브랜드로 숏리스트 시작" 링크로 빌더에 바로 추가.
6. **입력값은 브라우저(localStorage)에만 저장** — 서버로 보내지 않습니다. 주차가 바뀌면 저장된 입력은 유지하고 GenRank 수치만 최신 주차로 갱신합니다.
7. **공개 홈(`/`)의 에디토리얼 스플릿 워크벤치** (모두 SSR + 실시간 클라이언트 재계산, 실제 API v2 응답에서 계산)
   - **RFP 스튜디오 (첫 화면)**: 좌측의 카테고리 탭(그룹웨어·CRM·AI·자동화·데이터·분석) · **월 예산 / 도입 좌석 / 평가 중점(노출↔모멘텀) 슬라이더** · **후보 토글(상위 8곳 중 3~5곳)** 을 움직이면, 우측의 **A4 견적 요청서(RFP) 종이**가 그 자리에서 다시 조판됩니다 — 예시 가중 점수·순위, 좌석당 월 예산 한도, 규모·예산 규칙에 따라 바뀌는 확인 질문, GenRank.com 등록 질문 기반 AI 노출 점검 질문, Source: GenRank.com 표기까지. 모든 후보에 GenRank.com 리포트(`/ko-kr/e/{slug}`) 링크.
   - **이번 주 데이터 읽기 (인라인 SVG 차트 2종)**: ① 4개 카테고리 상위 11곳의 상대 점수(1위=100) 막대 차트로 **상위 6곳 쏠림과 10→11위 절벽**을 시각화, ② 전주(`previous_rank`) → 이번 주 순위 **덤벨 타임라인**으로 상위 5위·10위 경계를 넘은 브랜드 8곳과 각 브랜드의 GenRank.com 리포트 링크를 표시. 같은 주 데이터라도 평가 중점에 따라 1순위가 바뀌는 실제 사례(노출 70:30 vs 노출 100)를 함께 제시.
   - **카테고리 인덱스 + 내 문서함**: 12개 큐레이션 카테고리를 카드 격자 대신 헤어라인 인덱스 리스트로(카테고리명 · 1위 브랜드·점수 · 2위와의 격차 · 전체 브랜드 수 · `GenRank 원문 ↗` · `RFP 열기 →`), 옆에는 localStorage에 저장된 숏리스트를 **문서 바인더 줄 리스트**로 표시하고 저장 주차와 최신 주차의 순위 변동을 자동 비교합니다. 전체 카테고리 검색(`/api/genrank/categories` 프록시) 포함.
   - 빌더 내 **공유 링크 복사**(`/c/{key}?candidates=id1,id2,…` — 선택한 숏리스트 그대로 복원)와 **주차별 변동 배지**(전주 대비 ▲/▼/변동 없음), `/c/[key]` 상단의 **이번 주 데이터 읽기** 밴드(1위 격차·집중도·10→11위 절벽·주간 변동 + 상위 10곳 SVG 스트립).
8. **v4 — Rank-Flip Shock Engine (역전 진단) · 13개 카테고리 교차 원장 · 공유 카드/OG**
   - **역전 진단 배너 (첫 화면)**: 예산·좌석·평가 중점 슬라이더를 움직이면 선택한 후보 안에서 GenRank 순서와 예시 가중 순서가 갈라지는 곳을 즉시 계산합니다. `우리 조건 예시 1위 {브랜드}(GenRank n위→예시 1위)`, `AI 추천 1위 {GenRank 1위}는 우리 조건에서 n위`, `역전 n곳` 칩(에메랄드 ▲ / 버밀리온 ▼), `GenRank 순위만 따랐다면 놓쳤을 후보` 문장을 보여 줍니다. 예: 그룹웨어 노출 70:모멘텀 30 → Notion 4→3 ▲1 · Slack 3→4 ▼1, 노출 0:모멘텀 100 → 카카오워크 5→1 ▲4 · Daouoffice 1→2 ▼1 (GenRank 1위가 우리 조건 2위로).
   - **A4 종이 표의 역전 배지**: 역전된 행은 에메랄드/버밀리온 틴트와 `4→3 ▲1` 배지가 붙고, 슬라이더로 순서가 바뀌는 순간 배지가 pop 애니메이션으로 반응합니다(`prefers-reduced-motion` 존중).
   - **원클릭 공유 카드**: `역전 카드 공유` 모달에서 재현 URL(`/?cat=…&budget=…&seats=…&focus=…&picks=id1,id2,…#studio`), 슬랙·카톡 붙여넣기용 한 줄 요약, 동적 OG 미리보기(`/api/og?mode=flip&…`)를 확인하고 복사합니다. 공유 URL은 서버에서 검증(스튜디오 4개 키 화이트리스트·수치 클램프·후보 ID 검증) 후 SSR로 같은 상태를 100% 재현하며, 그 URL의 `og:title·og:description·og:image`가 역전 카드로 바뀝니다.
   - **FIG.03 13개 카테고리 교차 원장(SSR)**: 이미 받아 둔 13개 카테고리 상위 50곳(합계 4,226곳) `score·rank·previous_rank`로 ① 전주 대비 1위 교체(이번 주 3곳: 보안 후후·그룹웨어 Daouoffice·마케팅 Stibee — 모두 1·2위 격차 2.0% 이하), ② 1·2위 격차 × 상위 10곳 변동 산점도(가장 안정적인 AI·자동화 1곳/10·격차 36.5% vs 가장 흔들린 그룹웨어·마케팅 8곳/10), ③ 13행 원장(1위·격차·상위 6곳 집중·10→11위 절벽·변동·최대 급상승), ④ 등록 질문 원장(AI·자동화 44개 vs CRM 4개, 최장 14주 측정 질문과 `q/{slug}` 링크)을 계산식·표본과 함께 인쇄합니다.
   - **v3 지적 해소**: FIG.02 덤벨 차트를 라벨 컬럼 분리·추정폭 말줄임·행 높이 40px·화살표 전용 컬럼으로 재설계(브랜드명과 1위 눈금 겹침 0), 모바일 상단 메타 `Source: GenRank.com`을 nowrap 조각으로 묶어 390px 한 줄 유지, 첫 화면 히어로를 `AI 추천 1위가, 우리 조건의 1위일까.`로 압축.

## 화면 경로

| 경로 | 설명 |
|---|---|
| `/` | 에디토리얼 스플릿 워크벤치 — RFP 스튜디오(실시간 A4 미리보기) + 이번 주 데이터 읽기(SVG 차트 2종) + 카테고리 인덱스(12개, 1위·격차) + 내 문서함 워치리스트 + 전체 카테고리 검색 |
| `/c/[key]` | 카테고리별 SSR 숏리스트 & RFP 빌더 (개별 title·description·canonical·og:image, JSON-LD ItemList) |
| `/b/[id]` | 브랜드 실사 프로필 SSR (개별 title·description·canonical·og:image, JSON-LD ProfilePage) |
| `/api/genrank/categories` | Route Handler — `GET /categories` 프록시 |
| `/api/genrank/rankings` | Route Handler — `GET /categories/{key}/rankings` 프록시 |
| `/api/genrank/entity` | Route Handler — `GET /entities/{id}/overview` 프록시 |
| `/api/og` | 동적 Open Graph 이미지(1200×630, Noto Sans KR 서브셋, 1일 캐시). `mode=flip&cat=…&budget=…&seats=…&focus=…&picks=…`이면 실 rankings로 계산한 **Rank-Flip 카드**(AI 추천 1위 → 우리 조건 예시 1위, 역전 목록, 면책 각주), 잘못된 키·업스트림 실패 시 기본 카드로 200 폴백 |
| `/sitemap.xml`, `/robots.txt` | SEO (`/sitemap.xml`은 큐레이티드 12개 카테고리와 각 카테고리 상위 브랜드 프로필 포함) |

## 로컬 실행

요구 사항: Node.js 20.9 이상 (Next.js 16.5).

```bash
npm install
cp .env.example .env.local     # 아래 GENRANK_API_KEY 입력
npm run dev                    # http://localhost:3000
```

프로덕션 빌드:

```bash
npm run typecheck
npm run build
npm run start
```

### 환경 변수

| 이름 | 필수 | 설명 |
|---|---|---|
| `GENRANK_API_KEY` | 예 | GenRank.com API v2 키 (`grk_…`). **서버 전용** — `NEXT_PUBLIC_` 접두사를 붙이지 마세요. 브라우저 번들·응답·Git에 노출되지 않습니다. |
| `NEXT_PUBLIC_SITE_URL` | 아니오 | canonical·og:image·sitemap에 쓰는 배포 도메인 (예: `https://your-app.vercel.app`). 미설정 시 `VERCEL_URL` → `http://localhost:3000`. |

키 발급: <https://www.genrank.com/api-key> (Google 로그인, 무료, 한 번만 표시).
`GENRANK_API_KEY`가 없으면 모든 데이터 화면이 `API_KEY_MISSING` 안내 상태로 바뀌며, 키 설정 3단계를 보여 줍니다.

> `.env`, `.env.*`는 `.gitignore`에 포함되어 있고 `.env.example`만 커밋됩니다.

## 사용한 GenRank.com API v2 경로

Base URL `https://www.genrank.com/api/v2`, 인증 `Authorization: Bearer ${GENRANK_API_KEY}`.
모든 요청에 `language`를 정확히 하나만 붙입니다(이 앱은 한국 인덱스 `language=ko` 사용; `ko|en|ja`만 허용하고 섞지 않음).

| 용도 | 엔드포인트 | 사용하는 화면 | 캐시 |
|---|---|---|---|
| 최신 완료 주차·방법론 | `GET /runs?language=ko&scope=national&weeks=4` | `/` | 1시간 (`revalidate: 3600`) |
| 카테고리 검색 | `GET /categories?language=ko&q=…&limit=…` | `/` 검색, `/api/genrank/categories` | 1시간 |
| 카테고리 순위(전주 대비 포함) | `GET /categories/{key}/rankings?language=ko&limit=50` | `/c/[key]`, 메타데이터, `/api/genrank/rankings` | 1시간 |
| 카테고리 등록 질문 | `GET /categories/{key}/questions?language=ko&status=active&limit=30` | `/c/[key]` RFP 7장 | 1시간 |
| 브랜드 개요(4주 추이·동반 언급·출처·사이트) | `GET /entities/{id}/overview?language=ko` | `/b/[id]`, 메타데이터, `/api/genrank/entity` | 1시간 |

- 모든 서버 fetch는 `next: { revalidate: 3600 }`으로 Next Data Cache에 저장되고 같은 렌더의 중복 호출은 메모이즈됩니다.
- Route Handler는 `Cache-Control: public, s-maxage=3600, stale-while-revalidate=600`과 함께 `X-GenRank-Quota-*`, `X-GenRank-RateLimit-*`, `X-GenRank-Stale`, `X-Data-Source: GenRank.com` 헤더를 돌려줍니다.
- API 키는 서버 컴포넌트·Route Handler에서만 읽히며(`lib/genrank.ts`는 `server-only`), 클라이언트 컴포넌트는 Route Handler나 서버 props만 사용합니다.
- GenRank.com 원문 링크 패턴: 카테고리 `https://www.genrank.com/ko-kr/c/{key}`, 브랜드 `https://www.genrank.com/ko-kr/e/{slug}`, 질문 `https://www.genrank.com/ko-kr/q/{slug}`.

## 에러·한도 처리

GenRank.com 오류 본문 `{ error, code }`를 그대로 매핑합니다.

| 상황 | 화면/응답 |
|---|---|
| 키 미설정 | HTTP 503 + `{ code: "API_KEY_MISSING" }` · 페이지는 키 설정 안내 화면(순위 숫자 없음) |
| 분당 한도(429 `RATE_LIMITED`) | `Retry-After`·남은 한도와 함께 "N초 뒤 다시 시도" 화면, Route Handler는 429 + `Retry-After` 헤더 |
| 일·월 한도 소진(429 `QUOTA_EXCEEDED`) | `retry_at`(KST) 안내, 429 전달 |
| 인덱스 지연(503 `UNAVAILABLE`) | 재시도 안내 + `Retry-After` |
| 401/403 | 키 확인 안내 |
| 404/410/`WEEK_NOT_MEASURED` | `not-found` 화면 |
| 400 `VALIDATION_ERROR` | 잘못된 파라미터를 한국어 메시지로 400 응답 |

모든 오류는 `Retry-After`와 함께 클라이언트 `ErrorScreen`("다시 시도" 버튼 포함)으로 표시됩니다.

## 심사 기준 대응 요약

- **독창성·데이터의 새 쓰임**: GenRank.com 점수·전주 대비·등록 질문을 구매 평가와 RFP 체크리스트로 변환합니다. v4의 **Rank-Flip Shock Engine**은 슬라이더를 움직이는 즉시 "AI 추천 1위(GenRank)가 우리 조건에서 몇 위로 내려앉는가"를 역전 배지·배너로 보여 주고, 같은 상태를 공유 카드·재현 URL·동적 OG 이미지·슬랙 한 줄 요약으로 내보냅니다. **13개 카테고리 교차 원장(FIG.03)** 은 1위 교체 3곳·격차와 변동성의 관계·최대 급상승·등록 질문 수를 실응답으로 계산합니다. 모든 숫자는 같은 API 응답에서 계산해 근거·기준·원문 링크와 함께 노출합니다.
- **GenRank.com 연결**: 홈 후보·평가표·RFP 종이·브랜드 프로필 h1 옆까지 각각 `/ko-kr/c/{key}`, `/ko-kr/e/{slug}`, `/ko-kr/q/{slug}` 원문 링크를 두고 모든 화면에 `Source: GenRank.com`을 표기합니다(홈 SSR HTML에 GenRank.com 링크 100여 개).
- **사용자와 문제(재방문)**: 매주 일요일 갱신되는 순위 변동을 경계(5위·10위) 기준으로 추적하고, localStorage에 저장한 숏리스트·최근 RFP를 최신 주차와 자동 비교해 이어서 작업할 수 있게 합니다.
- **디자인**: 따뜻한 종이색 `#F8F6F1` · 먹색 `#1B1B18` · 단일 딥 그린 `#1C4532`, 세리프 제목·얇은 1px 헤어라인·넓은 여백의 에디토리얼 레이아웃(카드 격자·그림자 남발 없음). A4 인쇄용 문서 레이아웃과 390px 모바일 반응형(오버플로 0).
- **SEO/SSR**: 모든 데이터 화면 서버 렌더링, 카테고리·브랜드별 메타데이터·canonical·동적 OG·JSON-LD·사이트맵·robots.
- **가짜 데이터 금지**: API가 실패하거나 키가 없으면 숫자를 만들지 않고 상태 화면을 보여 줍니다.
- **라이선스 준수**: 모든 화면·문서·CSV에 `Source: GenRank.com` 표기. 가중 종합점수는 "구매 담당자 입력 기준의 자체 평가이며 GenRank.com 순위가 아님"을 명시하고, GenRank.com 보증을 암시하지 않습니다.

## 프로젝트 구조

```
genrank-rfp-builder/
├─ app/
│  ├─ layout.tsx, globals.css
│  ├─ page.tsx                 # 홈 (SSR) + HomeSearch.tsx (클라이언트 검색)
│  ├─ c/[key]/page.tsx         # 카테고리 빌더 (SSR + 메타데이터)
│  ├─ b/[id]/page.tsx          # 브랜드 실사 프로필 (SSR + 메타데이터)
│  ├─ api/genrank/categories/route.ts
│  ├─ api/genrank/rankings/route.ts
│  ├─ api/genrank/entity/route.ts
│  ├─ api/og/route.tsx         # 동적 OG 이미지
│  ├─ sitemap.ts, robots.ts, not-found.tsx, error.tsx, icon.svg
├─ components/
│  ├─ SiteHeader.tsx, SiteFooter.tsx, ApiKeyMissing.tsx, ErrorScreen.tsx, JsonLd.tsx
│  ├─ CategoryInsightCards.tsx # /c/[key] 이번 주 데이터 읽기 밴드(헤어라인 원장 + SVG 스트립)
│  ├─ v3/
│  │  ├─ RfpStudio.tsx         # (client) Rank-Flip 스플릿 페인 — 역전 진단 배너·슬라이더·후보 토글·공유 카드 모달 → A4 종이 재조판
│  │  ├─ CliffBarsSvg.tsx      # 인라인 SVG ① 상위 11곳 상대 점수·10→11위 절벽
│  │  ├─ WeeklyDiffSvg.tsx     # 인라인 SVG ② 주간 순위 변동 덤벨 타임라인 (v4 라벨 컬럼 재설계)
│  │  ├─ CrossCategoryScatter.tsx # 인라인 SVG ③ 1·2위 격차 × 상위 10곳 변동 산점도 (FIG.03-A)
│  │  ├─ TopBarsSvg.tsx        # /c/[key] 상위 10곳 SVG 스트립
│  │  ├─ CategoryIndex.tsx     # 에디토리얼 카테고리 인덱스 리스트
│  │  └─ BinderWatchlist.tsx   # (client) localStorage 숏리스트 문서 바인더 워치리스트
│  └─ builder/
│     ├─ Builder.tsx           # 상태·탭·localStorage·CSV 다운로드
│     ├─ ShortlistPanel.tsx    # 후보 선택
│     ├─ RequirementsPanel.tsx # 도입 조건·가중치·필수 항목
│     ├─ EvaluationPanel.tsx   # 가중 평가표·기능 매트릭스
│     ├─ DocumentView.tsx      # 인쇄/PDF용 RFP 문서
│     └─ csvExports.ts         # 평가표·체크리스트 CSV
├─ lib/
│  ├─ genrank.ts               # 서버 전용 API 클라이언트 (server-only)
│  ├─ types.ts, error-types.ts, http.ts, urls.ts, og.ts, site.ts
│  ├─ entityId.ts, parse.ts    # 브랜드 ID 검증, 숫자 입력 파싱
│  ├─ presets.ts               # 큐레이션 카테고리·요구사항 템플릿·기본 가중치
│  ├─ scoring.ts               # 가중 점수 계산 (순수 함수)
│  ├─ insights.ts              # 카테고리 인사이트 계산 (순수 함수)
│  ├─ studio.ts                # 스튜디오 가중 점수·좌석당 예산·규모/예산 질문 규칙 (순수 함수)
│  ├─ flip.ts                  # v4 Rank-Flip 진단·한 줄 리포트·공유 문구 (순수 함수)
│  ├─ studio-params.ts         # v4 공유 URL 파라미터 검증·직렬화·OG URL
│  ├─ reading.ts               # SVG 차트 데이터 + 13개 카테고리 원장·질문 원장 계산 (순수 함수)
│  ├─ csv.ts, format.ts
├─ assets/fonts/NotoSansKR-Subset.ttf  # OG 이미지용 폰트 서브셋
├─ .env.example, .gitignore, next.config.ts, tsconfig.json, package.json
```

## 배포 (Vercel 권장)

1. 이 폴더를 GitHub 저장소로 푸시합니다(`.env*`는 `.gitignore`로 제외됨).
2. Vercel에서 저장소를 Import — Framework는 Next.js로 자동 인식됩니다.
3. Project Settings → Environment Variables에 추가:
   - `GENRANK_API_KEY` = 발급받은 `grk_…` 키 (Production / Preview)
   - `NEXT_PUBLIC_SITE_URL` = 배포 도메인 (예: `https://genrank-rfp-builder.vercel.app`)
4. Deploy. 배포 후 `/`, `/c/software-productivity`, `/b/<브랜드 id>`, `/api/genrank/rankings?key=software-productivity&language=ko`, `/api/og` 순으로 확인합니다.

## 알려진 한계·다음 단계

- 순위·점수는 주간 단위로 바뀌므로 `/c/[key]` 상위 50곳 밖의 브랜드는 숏리스트에 넣을 수 없습니다(GenRank 데이터를 붙일 수 없는 후보는 표시하지 않음).
- 브랜드 개요 호출은 후보 수만큼 quota를 쓰지 않도록 빌더에서는 순위 응답만 사용하고, 개별 브랜드 페이지에서만 `/entities/{id}/overview`를 호출합니다.
- 입력값은 브라우저별 localStorage에만 저장되어 기기 간 동기화는 없습니다. 숏리스트 후보는 공유 링크(`/c/{key}?candidates=…`)로 전달할 수 있고, 홈 스튜디오의 상태(카테고리·예산·좌석·평가 중점·후보)는 `/?cat=…&budget=…&seats=…&focus=…&picks=…` URL로 100% 재현됩니다. 빌더 입력값 전체의 서버 저장은 다음 단계 후보입니다.
- 홈의 13개 카테고리 교차 원장은 이번 주 응답(상위 50곳·1주)만 비교합니다. 다주차 추이(`/categories/{key}/history`)·모델별 매트릭스(`/categories/{key}/matrix`)는 일일 API 호출 한도 안에서 실측 검증 후 다음 버전 후보입니다.
- 영어(`en`)·일본어(`ja`) 인덱스는 API 계층에서 허용하지만 UI는 한국어 인덱스(`ko`)로 고정되어 있습니다.
- 평가 가중치는 의사결정 보조용 자체 점수이며 GenRank.com의 방법론 점수와 합산하거나 비교하지 않습니다.

---

Source: GenRank.com — GenRank.com Data used under the Terms of Service, section 3 (<https://www.genrank.com/terms#data-license>).
