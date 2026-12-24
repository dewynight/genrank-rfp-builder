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
7. **공개 홈(`/`)의 라이브 샘플·인사이트·재방문 요소** (모두 SSR, 실제 API v2 응답에서 계산)
   - **샘플 평가·RFP 미리보기**: `software-productivity-groupware` 상위 5곳 비교표(GenRank 순위·점수·전주 대비 + 예시 가중 평가 결과, "샘플 시뮬레이션 · 자체 가중 평가 (GenRank 공식 순위와 별개)" 표기), 자동 생성 벤더 확인 질문 3개, RFP 요청서 스니펫, `이 구성으로 직접 RFP 만들기 →` CTA.
   - **데이터 인사이트**: 1위 vs 2~5위 점수 격차(%), 상위 5곳·10곳 점수 집중도(%), 10→11위 점수 하락 폭, 4개 카테고리(그룹웨어·CRM·AI·데이터) 비교. 모든 문장 아래에 주차·방법론·원시 점수 기준과 GenRank 원문 링크 표기.
   - **주간 변동 추적**: 전주(`previous_rank`) 대비 상위 10위 안 순위 변동(▲/▼/NEW), 변동이 없으면 변동 폭 0위로 정직하게 표시.
   - **내 저장 숏리스트 · 최근 RFP**: localStorage에 저장된 카테고리·후보 수·마지막 평가 시각·저장 주차를 보여 주고, 최신 주차 순위와의 변동을 자동 비교해 원클릭으로 이어서 작업.
   - **GenRank.com 원문 링크**: 홈 카테고리 카드(`/ko-kr/c/{key}`), 카테고리 빌더·평가표·RFP 문서의 브랜드명 옆(`/ko-kr/e/{slug}`), 브랜드 프로필 h1 옆과 카테고리 표, 샘플 미리보기의 모든 후보에 원문 링크와 `Source: GenRank.com` 표기.
   - 빌더 내 **공유 링크 복사**(`/c/{key}?candidates=id1,id2,…` — 선택한 숏리스트 그대로 복원)와 **주차별 변동 배지**(전주 대비 ▲/▼/변동 없음).

## 화면 경로

| 경로 | 설명 |
|---|---|
| `/` | 카테고리 검색 + SSR 샘플 평가·RFP 미리보기 + 데이터 인사이트 + 주간 변동 추적 + 내 저장 숏리스트 + 바로 시작하기(큐레이션 12개 카테고리, 각 카드에 GenRank 원문 순위 링크) + 최신 완료 주차 표시 |
| `/c/[key]` | 카테고리별 SSR 숏리스트 & RFP 빌더 (개별 title·description·canonical·og:image, JSON-LD ItemList) |
| `/b/[id]` | 브랜드 실사 프로필 SSR (개별 title·description·canonical·og:image, JSON-LD ProfilePage) |
| `/api/genrank/categories` | Route Handler — `GET /categories` 프록시 |
| `/api/genrank/rankings` | Route Handler — `GET /categories/{key}/rankings` 프록시 |
| `/api/genrank/entity` | Route Handler — `GET /entities/{id}/overview` 프록시 |
| `/api/og` | 동적 Open Graph 이미지(1200×630, Noto Sans KR 서브셋, 1일 캐시) |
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

- **독창성·데이터의 새 쓰임**: GenRank.com 점수·전주 대비·등록 질문을 구매 평가와 RFP 체크리스트로 변환. 가중치·예산·기능 확인이 실제 견적 요청 문서로 이어지는 실무 워크플로. 홈의 인사이트 카드(1위 격차·집중도·카테고리 비교)와 주간 변동 추적도 같은 API 응답에서 계산해 근거·기준과 함께 노출합니다.
- **GenRank.com 연결**: 홈 카테고리 카드·샘플 후보·평가표·RFP 문서·브랜드 프로필 h1 옆까지 각각 `/ko-kr/c/{key}`, `/ko-kr/e/{slug}` 원문 링크를 두고 모든 화면에 `Source: GenRank.com`을 표기합니다.
- **사용자와 문제(재방문)**: 매주 일요일 갱신되는 순위 변동을 홈에서 추적하고, localStorage에 저장한 숏리스트·최근 RFP를 최신 주차와 자동 비교해 이어서 작업할 수 있게 합니다.
- **디자인**: 따뜻한 오프화이트 `#F6F5F1` · 딥 차콜 `#1C1D1F` · 얇은 보더 `#DCDAD2` · 단일 딥 그린 `#1E4D3B`. 그라데이션·이모지·글래스모피즘·색 띠 카드·빈말 카피 없음. A4 인쇄용 문서 레이아웃과 640/820/1020px 반응형.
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
│  ├─ SamplePreviewSection.tsx # 홈 SSR 샘플 평가표·벤더 질문·RFP 스니펫
│  ├─ HomeInsightsSection.tsx  # 홈 4개 카테고리 비교 인사이트
│  ├─ WeeklyMoversPanel.tsx    # 홈 주간 변동 추적
│  ├─ MyShortlistPanel.tsx     # 홈 localStorage 저장 숏리스트·최근 RFP (client)
│  ├─ CategoryInsightCards.tsx # /c/[key] 카테고리 인사이트 카드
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
│  ├─ insights.ts              # 실데이터 인사이트·샘플 가중 평가 계산 (순수 함수)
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
- 입력값은 브라우저별 localStorage에만 저장되어 기기 간 동기화는 없습니다. 숏리스트 후보는 공유 링크(`/c/{key}?candidates=…`)로 전달할 수 있지만 예산·평가 입력값 전체의 서버 저장은 다음 단계 후보입니다.
- 영어(`en`)·일본어(`ja`) 인덱스는 API 계층에서 허용하지만 UI는 한국어 인덱스(`ko`)로 고정되어 있습니다.
- 평가 가중치는 의사결정 보조용 자체 점수이며 GenRank.com의 방법론 점수와 합산하거나 비교하지 않습니다.

---

Source: GenRank.com — GenRank.com Data used under the Terms of Service, section 3 (<https://www.genrank.com/terms#data-license>).
