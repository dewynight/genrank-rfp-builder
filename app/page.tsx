import type { Metadata } from 'next';
import Link from 'next/link';

import { ApiKeyMissing } from '@/components/ApiKeyMissing';
import { ErrorScreen } from '@/components/ErrorScreen';
import { HomeInsightsSection } from '@/components/HomeInsightsSection';
import { MyShortlistPanel } from '@/components/MyShortlistPanel';
import { SamplePreviewSection } from '@/components/SamplePreviewSection';
import { WeeklyMoversPanel } from '@/components/WeeklyMoversPanel';
import { GenRankError, getCategoryQuestions, getCategoryRankings, getRuns, serializeError } from '@/lib/genrank';
import {
  COMPARE_CATEGORY_KEYS,
  SAMPLE_CATEGORY_KEY,
  buildCategoryInsight,
  buildSampleCandidates,
  buildVendorQuestions,
  type CategoryInsight,
} from '@/lib/insights';
import { CURATED_CATEGORIES, getRequirementSeeds } from '@/lib/presets';
import { genrankCategoryUrl } from '@/lib/urls';
import type { SerializedGenRankError } from '@/lib/error-types';
import type { CategoryQuestionsResponse, CategoryRankingsResponse } from '@/lib/types';

import { HomeSearch } from './HomeSearch';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

interface EditionInfo {
  week_start: string;
  methodology_version: string | null;
}

export default async function HomePage() {
  let edition: EditionInfo | null = null;
  let keyMissing = false;
  let upstreamError: SerializedGenRankError | null = null;

  try {
    const { data } = await getRuns({ language: 'ko', weeks: 4 });
    const completed = data.runs.find((r) => r.scope === 'national' && r.status === 'completed');
    if (completed) {
      edition = {
        week_start: completed.week_start,
        methodology_version: data.meta.methodology_version ?? null,
      };
    }
  } catch (error) {
    if (error instanceof GenRankError && error.code === 'API_KEY_MISSING') {
      keyMissing = true;
    } else {
      upstreamError = serializeError(error);
    }
  }

  // Real GenRank.com API v2 data for the home page: 4 category comparisons + sample preview.
  // Every number rendered from here is computed in lib/insights.ts; failures degrade quietly.
  const [rankResults, questionData] = await Promise.all([
    Promise.allSettled(
      COMPARE_CATEGORY_KEYS.map((key) => getCategoryRankings(key, { language: 'ko', limit: 50 })),
    ),
    getCategoryQuestions(SAMPLE_CATEGORY_KEY, { language: 'ko', limit: 30 })
      .then((res) => res.data as CategoryQuestionsResponse)
      .catch(() => null),
  ]);

  const rankingsByKey = new Map<string, CategoryRankingsResponse>();
  COMPARE_CATEGORY_KEYS.forEach((key, index) => {
    const result = rankResults[index];
    if (result && result.status === 'fulfilled') {
      rankingsByKey.set(key, result.value.data);
    }
  });

  const insights: CategoryInsight[] = COMPARE_CATEGORY_KEYS.map((key) => rankingsByKey.get(key))
    .filter((data): data is CategoryRankingsResponse => Boolean(data))
    .map((data) => buildCategoryInsight(data));

  const sampleData = rankingsByKey.get(SAMPLE_CATEGORY_KEY) ?? null;
  const sampleInsight = insights.find((i) => i.key === SAMPLE_CATEGORY_KEY) ?? null;
  const sampleCandidates = sampleData ? buildSampleCandidates(sampleData, 5) : [];
  const sampleSeeds = getRequirementSeeds(SAMPLE_CATEGORY_KEY);
  const vendorQuestions = buildVendorQuestions(sampleSeeds, 3);

  return (
    <main className="page">
      <section className="hero">
        <p className="eyebrow">GenRank.com API v2 · 벤더 선정 워크플로</p>
        <h1>
          요구조건을 고르면,
          <br />
          숏리스트와 견적 요청서가 나옵니다.
        </h1>
        <p className="lead">
          예산·규모·필수 기능·중요도를 정하면 GenRank.com의 AI 추천 순위를 바탕으로 후보 3~5곳을 비교하고,
          그대로 보낼 수 있는 RFP 체크리스트와 평가표를 바로 만듭니다. 아래에서 이번 주 실제 데이터로 만든
          평가표·RFP 미리보기와 주간 인사이트를 먼저 확인해 보세요.
        </p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#sample">
            이번 주 샘플 평가·RFP 보기 ↓
          </a>
          <a className="btn" href="#insights">
            데이터 인사이트 보기
          </a>
          <a className="btn" href="#categories">
            카테고리 고르기
          </a>
        </div>
        {edition ? (
          <div className="edition-line">
            <span>
              한국 인덱스 최신 완료 주차 <strong>{edition.week_start}</strong>
            </span>
            {edition.methodology_version ? <span>방법론 v{edition.methodology_version}</span> : null}
            <span>
              데이터 출처 <strong>GenRank.com</strong>
            </span>
          </div>
        ) : null}
      </section>

      {keyMissing ? (
        <ApiKeyMissing context="카테고리 순위를 불러오려면 서버에 GenRank.com API 키가 필요합니다." />
      ) : null}
      {upstreamError ? <ErrorScreen error={upstreamError} fallbackHref="/" /> : null}

      <div className="section" style={{ marginTop: keyMissing || upstreamError ? 22 : 0 }}>
        <HomeSearch />
      </div>

      <SamplePreviewSection
        insight={sampleInsight}
        candidates={sampleCandidates}
        vendorQuestions={vendorQuestions}
        genrankQuestions={questionData}
        requirementTotal={sampleSeeds.length}
      />

      <HomeInsightsSection insights={insights} />

      {insights.length > 0 ? (
        <section className="section" id="weekly" aria-labelledby="weekly-title">
          <div className="section-head">
            <h2 id="weekly-title">매주 다시 오는 이유 — 주간 변동 추적과 내 숏리스트</h2>
            <span className="sub">
              GenRank.com은 매주 일요일 새 주차를 측정합니다
              {edition?.week_start ? ` · ${edition.week_start} 주차 기준` : ''}
            </span>
          </div>
          <div className="two-col">
            <WeeklyMoversPanel insights={insights} />
            <MyShortlistPanel currentWeek={edition?.week_start ?? null} />
          </div>
        </section>
      ) : null}

      <section className="section" id="categories" aria-labelledby="categories-title">
        <div className="section-head">
          <h2 id="categories-title">바로 시작하기</h2>
          <span className="sub">카테고리를 고르면 숏리스트 빌더가 열립니다 · 실제 카테고리 키 기준</span>
        </div>
        <div className="category-grid">
          {CURATED_CATEGORIES.map((cat) => (
            <div key={cat.key} className="category-card">
              <Link href={`/c/${cat.key}`} className="card-main">
                <span className="group">{cat.group}</span>
                <span className="name">{cat.name}</span>
                <span className="blurb">{cat.blurb}</span>
                <span className="arrow">숏리스트 만들기 →</span>
              </Link>
              <a
                className="card-source"
                href={genrankCategoryUrl(cat.key)}
                target="_blank"
                rel="noopener noreferrer"
              >
                GenRank 원문 순위 ↗
              </a>
            </div>
          ))}
        </div>
        <p className="insight-basis">
          모든 카테고리·브랜드 순위와 점수는 GenRank.com 한국 인덱스 API v2 응답에서 가져오며, 각 카드와 페이지에서
          GenRank.com 원문으로 바로 이동할 수 있습니다. Source: GenRank.com
        </p>
      </section>

      <section className="section" id="how" aria-labelledby="how-title">
        <div className="section-head">
          <h2 id="how-title">이렇게 동작합니다</h2>
        </div>
        <div className="how-it-works">
          <div className="how-step">
            <span className="step-no">01</span>
            <h3>후보 고르기</h3>
            <p>
              GenRank.com 주간 순위 상위 50곳 중 3~5곳을 고릅니다. 순위, 점수, 전주 대비 변동은 모두
              GenRank.com의 이번 주 에디션 값입니다.
            </p>
          </div>
          <div className="how-step">
            <span className="step-no">02</span>
            <h3>요구조건과 가중치</h3>
            <p>
              월 예산, 도입 규모, 필수 기능, 항목별 중요도를 정하고 후보별 견적가·기능 확인 상태·평점을
              입력합니다. 입력값은 이 브라우저에만 저장됩니다.
            </p>
          </div>
          <div className="how-step">
            <span className="step-no">03</span>
            <h3>평가표와 RFP</h3>
            <p>
              가중 종합점수 비교표를 확인하고, 확인이 필요한 기능을 질문으로 바꾼 견적 요청서(RFP)를
              인쇄·PDF·CSV로 내보냅니다.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
