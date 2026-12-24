import type { Metadata } from 'next';
import Link from 'next/link';

import { ApiKeyMissing } from '@/components/ApiKeyMissing';
import { ErrorScreen } from '@/components/ErrorScreen';
import { BinderWatchlist } from '@/components/v3/BinderWatchlist';
import { CategoryIndex, type DirectoryEntry } from '@/components/v3/CategoryIndex';
import { CliffBarsSvg } from '@/components/v3/CliffBarsSvg';
import { CrossCategoryScatter } from '@/components/v3/CrossCategoryScatter';
import { RfpStudio } from '@/components/v3/RfpStudio';
import { WeeklyDiffSvg } from '@/components/v3/WeeklyDiffSvg';
import { formatInt, formatNumber, formatScore, rankDelta, todayIsoDateKst } from '@/lib/format';
import {
  buildFlipDiagnosis,
  flipCompactList,
  flipShockLine,
} from '@/lib/flip';
import {
  GenRankError,
  getCategoryQuestions,
  getCategoryRankings,
  getRuns,
  serializeError,
} from '@/lib/genrank';
import { buildCategoryInsight, type CategoryInsight } from '@/lib/insights';
import { CURATED_CATEGORIES, getRequirementSeeds } from '@/lib/presets';
import {
  LEDGER_TAB,
  buildCategoryLedger,
  buildCliffCategory,
  buildQuestionLedger,
  collectMovers,
  groupBoundaryMovers,
  type CategoryLedgerRow,
  type CliffCategory,
  type QuestionLedgerRow,
} from '@/lib/reading';
import {
  STUDIO_CATEGORY_META,
  STUDIO_DEFAULTS,
  STUDIO_TOP_N,
  buildFocusExample,
  scoreStudioCandidates,
  sortStudioScores,
  type StudioCategoryData,
} from '@/lib/studio';
import {
  buildFlipOgUrl,
  buildStudioShareQuery,
  isValidStudioCategory,
  parseStudioShareParams,
} from '@/lib/studio-params';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from '@/lib/urls';
import type { SerializedGenRankError } from '@/lib/error-types';
import type { CategoryQuestionsResponse, CategoryRankingsResponse } from '@/lib/types';

import { HomeSearch } from './HomeSearch';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

interface EditionInfo {
  week_start: string;
  methodology_version: string | null;
}

const STUDIO_KEYS = STUDIO_CATEGORY_META.map((m) => m.key);
const DIRECTORY_EXTRA_KEYS = CURATED_CATEGORIES.map((c) => c.key).filter(
  (k) => !STUDIO_KEYS.includes(k),
);

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function buildStudioCategoryData(key: string, data: CategoryRankingsResponse): StudioCategoryData {
  const meta = STUDIO_CATEGORY_META.find((m) => m.key === key);
  return {
    key,
    tab: meta?.tab ?? key,
    name: data.category.name_ko ?? data.category.name_en,
    weekStart: data.week_start,
    previousWeek: data.previous_week,
    methodologyVersion: data.methodology_version,
    totalBrands: data.total,
    rows: data.rankings
      .slice()
      .sort((a, b) => a.rank - b.rank)
      .slice(0, STUDIO_TOP_N),
    question: null,
    questionTotal: 0,
    seeds: getRequirementSeeds(key),
  };
}

/**
 * When a share link carries a valid studio state (cat + budget + seats + focus + picks),
 * the page's metadata becomes the Rank-Flip card for that state — including the dynamic
 * OG image — so pasting the link into Slack/KakaoTalk shows the shared diagnosis.
 * Without share params the home keeps the site-wide default metadata.
 */
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = await searchParams;
  const catKey = firstParam(sp.cat)?.trim();
  if (!isValidStudioCategory(catKey)) {
    return { alternates: { canonical: '/' } };
  }
  const meta = STUDIO_CATEGORY_META.find((m) => m.key === catKey);
  if (!meta) return { alternates: { canonical: '/' } };
  try {
    const { data } = await getCategoryRankings(catKey, { language: 'ko', limit: 50 });
    const categoryData = buildStudioCategoryData(catKey, data);
    if (categoryData.rows.length === 0) return { alternates: { canonical: '/' } };
    const state = parseStudioShareParams(sp, [categoryData]);
    if (!state) return { alternates: { canonical: '/' } };
    const diag = buildFlipDiagnosis(categoryData, state.picks, state.focus);
    if (!diag) return { alternates: { canonical: '/' } };

    const title = diag.leaderChanged
      ? `${meta.tab} 역전 카드 — AI 추천 1위 ${diag.topLeader.name} → 우리 조건 1위 ${diag.weightedLeader.row.name} | RFP Builder`
      : `${meta.tab} 역전 카드 — AI 추천 1위 ${diag.topLeader.name} 유지, 역전 ${diag.flips.length}곳 | RFP Builder`;
    const description = `${diag.weekStart} 주차(방법론 v${diag.methodologyVersion}) · ${flipShockLine(diag)}${
      diag.flips.length > 0 ? ` 역전 ${diag.flips.length}곳: ${flipCompactList(diag)}.` : ''
    } Source: GenRank.com · 예시 가중 평가(GenRank.com 공식 순위 아님)`;
    const og = buildFlipOgUrl(state);
    const url = `/?${buildStudioShareQuery(state)}`;
    return {
      title: { absolute: title },
      description,
      alternates: { canonical: '/' },
      openGraph: {
        type: 'website',
        locale: 'ko_KR',
        siteName: 'RFP Builder',
        url,
        title,
        description,
        images: [{ url: og, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [og],
      },
    };
  } catch {
    return { alternates: { canonical: '/' } };
  }
}

export default async function HomePage({ searchParams }: PageProps) {
  const sp = await searchParams;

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

  // One round of parallel requests, all cached for an hour by the GenRank client:
  //  - the four studio categories with their full top 50 (studio + charts + ledger)
  //  - the remaining curated categories with top 50 (directory + 13-category ledger)
  //  - the four studio categories' registered questions (AI 노출 점검 질문)
  // Same call count as v3 (only the payload size of the extra categories grew 5 → 50).
  const [studioResults, extraResults, questionResults] = await Promise.all([
    Promise.allSettled(
      STUDIO_KEYS.map((key) => getCategoryRankings(key, { language: 'ko', limit: 50 })),
    ),
    Promise.allSettled(
      DIRECTORY_EXTRA_KEYS.map((key) => getCategoryRankings(key, { language: 'ko', limit: 50 })),
    ),
    Promise.allSettled(
      STUDIO_KEYS.map((key) => getCategoryQuestions(key, { language: 'ko', limit: 30 })),
    ),
  ]);

  const rankingsByKey = new Map<string, CategoryRankingsResponse>();
  STUDIO_KEYS.forEach((key, index) => {
    const result = studioResults[index];
    if (result && result.status === 'fulfilled') rankingsByKey.set(key, result.value.data);
  });
  DIRECTORY_EXTRA_KEYS.forEach((key, index) => {
    const result = extraResults[index];
    if (result && result.status === 'fulfilled') rankingsByKey.set(key, result.value.data);
  });

  const questionsByKey = new Map<string, CategoryQuestionsResponse>();
  STUDIO_KEYS.forEach((key, index) => {
    const result = questionResults[index];
    if (result && result.status === 'fulfilled') questionsByKey.set(key, result.value.data);
  });

  /* ---------------- Studio data (client split-pane) ---------------- */
  const studioData: StudioCategoryData[] = STUDIO_CATEGORY_META.flatMap((meta) => {
    const data = rankingsByKey.get(meta.key);
    if (!data) return [];
    const q = questionsByKey.get(meta.key) ?? null;
    const firstQuestion = q && q.questions.length > 0 ? q.questions[0] : null;
    const base = buildStudioCategoryData(meta.key, data);
    return [
      {
        ...base,
        question: firstQuestion ? { text: firstQuestion.text, slug: firstQuestion.slug } : null,
        questionTotal: q?.total ?? q?.questions.length ?? 0,
      },
    ];
  });

  const weekStart = studioData[0]?.weekStart ?? edition?.week_start ?? null;
  const previousWeek = studioData[0]?.previousWeek ?? null;
  const methodologyVersion = studioData[0]?.methodologyVersion ?? edition?.methodology_version ?? null;

  // v4 share link: restore the exact studio state from the URL (validated).
  const initialStudio = parseStudioShareParams(sp, studioData);

  /* ---------------- Reading charts ---------------- */
  const cliffCategories: CliffCategory[] = STUDIO_CATEGORY_META.flatMap((meta) => {
    const data = rankingsByKey.get(meta.key);
    if (!data) return [];
    const cliff = buildCliffCategory(data, meta.tab);
    return cliff ? [cliff] : [];
  });

  const movers = collectMovers(
    STUDIO_CATEGORY_META.flatMap((meta) => {
      const data = rankingsByKey.get(meta.key);
      return data ? [{ data, tab: meta.tab }] : [];
    }),
    12,
  );
  const boundaryGroups = groupBoundaryMovers(movers);

  const focusExample = studioData[0] ? buildFocusExample(studioData[0]) : null;

  // Chart 1 editorial highlights, computed from the same responses.
  const densestCluster = cliffCategories.slice().sort((a, b) => b.top6SharePct - a.top6SharePct)[0] ?? null;
  const biggestCliff = cliffCategories
    .filter((c) => c.cliffDropPct !== null)
    .sort((a, b) => (b.cliffDropPct ?? 0) - (a.cliffDropPct ?? 0))[0] ?? null;
  const tightestRace = studioData
    .map((c) => {
      const leader = c.rows[0];
      const second = c.rows[1];
      if (!leader || !second || leader.score <= 0) return null;
      return {
        tab: c.tab,
        name: c.name,
        leaderName: leader.name,
        gapPct: Math.round(((leader.score - second.score) / leader.score) * 1000) / 10,
      };
    })
    .filter(
      (v): v is { tab: string; name: string; leaderName: string; gapPct: number } => Boolean(v),
    )
    .sort((a, b) => a.gapPct - b.gapPct)[0] ?? null;

  // Focus-sensitivity figures for the pull quote (groupware default vs full exposure).
  const focusCat = studioData[0] ?? null;
  const focusCatDefault = focusCat
    ? sortStudioScores(
        scoreStudioCandidates(focusCat.rows.slice(0, 5), STUDIO_DEFAULTS.focus, focusCat.rows[0]?.score ?? 0),
      )
    : [];
  const focusCatFull = focusCat
    ? sortStudioScores(scoreStudioCandidates(focusCat.rows.slice(0, 5), 100, focusCat.rows[0]?.score ?? 0))
    : [];

  /* ---------------- FIG.03: 13-category cross ledger ---------------- */
  const ledgerRaw: CategoryLedgerRow[] = [];
  for (const meta of STUDIO_CATEGORY_META) {
    const data = rankingsByKey.get(meta.key);
    if (!data) continue;
    const row = buildCategoryLedger(data, meta.tab);
    if (row) ledgerRaw.push(row);
  }
  for (const key of DIRECTORY_EXTRA_KEYS) {
    const data = rankingsByKey.get(key);
    if (!data) continue;
    const row = buildCategoryLedger(data, LEDGER_TAB[key] ?? key);
    if (row) ledgerRaw.push(row);
  }
  const ledger = ledgerRaw
    .slice()
    .sort(
      (a, b) =>
        b.changedTop10 - a.changedTop10 || (a.gapPct ?? Number.POSITIVE_INFINITY) - (b.gapPct ?? Number.POSITIVE_INFINITY),
    );
  const swaps = ledger
    .filter((r) => r.leaderSwapped)
    .slice()
    .sort((a, b) => (a.gapPct ?? 99) - (b.gapPct ?? 99));
  const retained = ledger.filter((r) => !r.leaderSwapped && r.gapPct !== null);
  const swapMaxGap = swaps.reduce((m, r) => Math.max(m, r.gapPct ?? 0), 0);
  const retainedMinGap = retained.reduce((m, r) => Math.min(m, r.gapPct ?? 99), 99);
  const retainedMinRow = retained.slice().sort((a, b) => (a.gapPct ?? 99) - (b.gapPct ?? 99))[0] ?? null;
  const mostStable =
    ledger
      .filter((r) => r.gapPct !== null)
      .slice()
      .sort((a, b) => a.changedTop10 - b.changedTop10 || (b.gapPct ?? 0) - (a.gapPct ?? 0))[0] ?? null;
  const maxChanged = ledger.reduce((m, r) => Math.max(m, r.changedTop10), 0);
  const mostVolatileRows = ledger.filter((r) => r.changedTop10 === maxChanged);
  const topRiser =
    ledger
      .map((r) => ({ row: r, mover: r.biggestRiser }))
      .filter((x): x is { row: CategoryLedgerRow; mover: NonNullable<CategoryLedgerRow['biggestRiser']> } => Boolean(x.mover))
      .sort((a, b) => b.mover.delta - a.mover.delta)[0] ?? null;
  const totalBrandsAll = ledger.reduce((s, r) => s + r.totalBrands, 0);

  const questionLedger: QuestionLedgerRow[] = STUDIO_CATEGORY_META.flatMap((meta) => {
    const q = questionsByKey.get(meta.key);
    return q ? [buildQuestionLedger(q, meta.tab)] : [];
  }).sort((a, b) => b.totalQuestions - a.totalQuestions);
  const questionMax = questionLedger[0] ?? null;
  const questionMin = questionLedger[questionLedger.length - 1] ?? null;
  const questionRatio =
    questionMax && questionMin && questionMin.totalQuestions > 0
      ? Math.round((questionMax.totalQuestions / questionMin.totalQuestions) * 10) / 10
      : null;
  const longestQuestion = questionLedger
    .map((q) => ({ row: q, top: q.topQuestion }))
    .filter((x): x is { row: QuestionLedgerRow; top: NonNullable<QuestionLedgerRow['topQuestion']> } => Boolean(x.top))
    .sort((a, b) => (b.top.weeksMeasured ?? 0) - (a.top.weeksMeasured ?? 0))[0] ?? null;

  /* ---------------- Category directory (12 curated) ---------------- */
  const directoryEntries: DirectoryEntry[] = CURATED_CATEGORIES.map((cat) => {
    const data = rankingsByKey.get(cat.key);
    const insight: CategoryInsight | null = data ? buildCategoryInsight(data) : null;
    return { cat, insight };
  });

  const today = todayIsoDateKst();

  return (
    <main className="page ed-page">
      {/* ---------- Masthead line ---------- */}
      <div className="ed-masthead">
        <span className="ed-masthead-kicker">
          GENRANK.COM API v2 · 주간 AI 추천 순위 → 견적 요청서(RFP)
        </span>
        <span className="ed-masthead-meta">
          {weekStart ? (
            <span className="ed-nb">
              한국 인덱스 <strong>{weekStart} 주차</strong>
            </span>
          ) : null}
          {methodologyVersion ? <span className="ed-nb"> · 방법론 v{methodologyVersion}</span> : null}
          <span className="ed-nb">
            {' · '}
            <strong>Source: GenRank.com</strong>
          </span>
        </span>
      </div>

      {keyMissing ? (
        <ApiKeyMissing context="카테고리 순위를 불러오려면 서버에 GenRank.com API 키가 필요합니다." />
      ) : null}
      {upstreamError ? <ErrorScreen error={upstreamError} fallbackHref="/" /> : null}

      {/* ---------- 1. Editorial split-pane studio (above the fold) ---------- */}
      {studioData.length > 0 ? (
        <section className="ed-studio" id="studio" aria-label="RFP 스튜디오 — 실시간 견적 요청서 미리보기">
          <RfpStudio categories={studioData} today={today} initialState={initialStudio} />
        </section>
      ) : null}

      {/* ---------- 2. Reading the index — inline SVG charts + cross ledger ---------- */}
      {cliffCategories.length > 0 ? (
        <section className="ed-section" id="reading" aria-labelledby="reading-title">
          <header className="ed-section-head">
            <p className="ed-kicker">이번 주 데이터 읽기 · Reading the index</p>
            <h2 id="reading-title">
              상위 6곳에 쏠린 추천,
              <br />그리고 10위에서 11위로 떨어지는 절벽.
            </h2>
            <p className="ed-sub">
              {weekStart} 주차 · 방법론 v{methodologyVersion} · GenRank.com 한국 인덱스{' '}
              {cliffCategories.length}개 카테고리 실제 응답에서 계산
            </p>
          </header>

          <p className="ed-lede">
            GenRank.com API v2의 주간 순위 응답 <span className="mono">score·rank·previous_rank</span>만으로
            계산했습니다. 이번 주 4개 카테고리에서 가장 쏠린 곳은{' '}
            <strong>{densestCluster?.name}</strong> — 상위 6곳이 상위 50곳 점수 합의{' '}
            <strong className="num">{formatNumber(densestCluster?.top6SharePct ?? 0, 1)}%</strong>를 차지하고, 가장
            깊은 절벽은 <strong>{biggestCliff?.name}</strong>의 10위{' '}
            <span className="num">{biggestCliff?.cliffUpper?.name}</span>(
            {formatScore(biggestCliff?.cliffUpper?.score ?? 0)})에서 11위{' '}
            <span className="num">{biggestCliff?.cliffLower?.name}</span>(
            {formatScore(biggestCliff?.cliffLower?.score ?? 0)})로 넘어가는{' '}
            <strong className="num">−{formatNumber(biggestCliff?.cliffDropPct ?? 0, 1)}%</strong>입니다. 1위 경쟁이
            가장 치열한 곳은 <strong>{tightestRace?.name}</strong>(1위 {tightestRace?.leaderName}) — 1위와 2위의
            격차가 <strong className="num">{formatNumber(tightestRace?.gapPct ?? 0, 1)}%</strong>입니다.
          </p>

          <figure className="ed-figure" id="chart-cliff">
            <figcaption className="ed-figure-head">
              <span className="ed-figure-no">FIG. 01</span>
              <h3>1위를 100으로 둔 상위 11곳 — 6곳 다음, 어디서 꺾이는가</h3>
            </figcaption>
            <p className="ed-figure-desc">
              막대 1~6위(진한 초록)가 이번 주 AI 추천의 ‘쏠림 구간’, 7~10위는 모래색, 11위는 빈 막대입니다. 10위에서
              11위로 넘어갈 때 꺾이는 폭이 5% 이상이면 붉은 점선으로 표시했습니다.
            </p>

            <div className="ed-cliff-grid">
              {cliffCategories.map((cat) => (
                <figure key={cat.key} className="ed-cliff">
                  <figcaption>
                    <span className="ed-cliff-cat">{cat.name}</span>
                    <span className="ed-cliff-leader">
                      1위 {cat.leader.name} {formatScore(cat.leader.score)}점 · 전체{' '}
                      {formatNumber(cat.totalBrands, 0)}곳
                    </span>
                  </figcaption>
                  <CliffBarsSvg category={cat} />
                  <dl className="ed-cliff-stats">
                    <div>
                      <dt>상위 6곳 집중</dt>
                      <dd>{formatNumber(cat.top6SharePct, 1)}%</dd>
                    </div>
                    <div>
                      <dt>상위 5곳 집중</dt>
                      <dd>{formatNumber(cat.top5SharePct, 1)}%</dd>
                    </div>
                    <div>
                      <dt>10→11위 절벽</dt>
                      <dd className={(cat.cliffDropPct ?? 0) >= 5 ? 'is-cliff' : undefined}>
                        {cat.cliffDropPct !== null ? `−${formatNumber(cat.cliffDropPct, 1)}%` : '—'}
                      </dd>
                    </div>
                  </dl>
                </figure>
              ))}
            </div>

            <div className="ed-legend" aria-hidden="true">
              <span>
                <i style={{ background: '#1c4532' }} />1~6위
              </span>
              <span>
                <i style={{ background: '#c9bb98' }} />7~10위
              </span>
              <span>
                <i className="is-empty" />11위
              </span>
            </div>

            <p className="ed-basis">
              계산 기준: GenRank.com API v2{' '}
              <span className="mono">GET /categories/{'{key}'}/rankings?language=ko&amp;limit=50</span> 응답의{' '}
              <span className="mono">score·rank</span> {weekStart} 주차(방법론 v{methodologyVersion}). 상대 점수 =
              해당 순위 score ÷ 1위 score × 100 · 상위 6곳 집중 = 1~6위 score 합 ÷ 표시된 상위 50곳 score 합 × 100 ·
              10→11위 절벽 = (10위 score − 11위 score) ÷ 10위 score × 100. 비교 카테고리:{' '}
              {cliffCategories.map((cat, idx) => (
                <span key={cat.key}>
                  {idx > 0 ? ', ' : ''}
                  <a href={genrankCategoryUrl(cat.key)} target="_blank" rel="noopener noreferrer">
                    {cat.name} GenRank 원문 ↗
                  </a>
                </span>
              ))}
              . 점수는 같은 카테고리·같은 주차 안에서만 비교합니다.
            </p>
          </figure>

          {movers.length > 0 ? (
            <figure className="ed-figure" id="chart-weekly">
              <figcaption className="ed-figure-head">
                <span className="ed-figure-no">FIG. 02</span>
                <h3>
                  {previousWeek} → {weekStart}, 경계를 넘은 브랜드
                </h3>
              </figcaption>
              <p className="ed-figure-desc">
                속이 빈 점이 전주({previousWeek}) 순위, 채운 점이 이번 주({weekStart}) 순위입니다. 세로 점선 두 개가
                ‘기본 숏리스트’인 상위 5위와 상위 10위 경계 — 이 선을 넘은 브랜드는 다음 주 숏리스트가 그대로 달라집니다.
              </p>

              <div className="ed-diff-layout">
                <div className="ed-diff-chart">
                  <WeeklyDiffSvg movers={movers} weekStart={weekStart ?? ''} previousWeek={previousWeek ?? ''} />
                  <p className="ed-diff-caption">
                    음영 행 = 상위 5위 또는 10위 경계를 넘은 브랜드 · 이름을 누르면 GenRank.com 리포트가 열립니다.
                  </p>
                  <p className="ed-diff-links">
                    GenRank 리포트:{' '}
                    {movers.map((m, idx) => (
                      <span key={`${m.categoryKey}-${m.id}`}>
                        {idx > 0 ? ' · ' : ''}
                        <a href={genrankEntityUrl(m.slug)} target="_blank" rel="noopener noreferrer">
                          {m.name} ↗
                        </a>
                      </span>
                    ))}
                  </p>
                </div>

                <div className="ed-boundary">
                  {boundaryGroups.map((group) => (
                    <div key={group.key} className="ed-boundary-group">
                      <h4>
                        {group.label}
                        <span>{group.hint}</span>
                      </h4>
                      <ul>
                        {group.items.map((m) => {
                          const delta = rankDelta(m.to, m.from);
                          return (
                            <li key={`${m.categoryKey}-${m.id}`} className="ed-boundary-item">
                              <span className="ed-boundary-cat">{m.categoryTab}</span>
                              <Link href={`/b/${m.id}`} className="ed-boundary-name">
                                {m.name}
                              </Link>
                              <span className="num ed-boundary-move">
                                전주 {m.from}위 → 이번 주 {m.to}위{' '}
                                <strong className={`delta-${delta.direction}`}>{delta.text}</strong>
                              </span>
                              <a
                                className="ed-inline-src"
                                href={genrankEntityUrl(m.slug)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                GenRank 리포트 ↗
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {focusExample ? (
                <div className="ed-pullquote">
                  <div>
                    <p className="ed-pullquote-kicker">이번 주 변동이 RFP를 바꾸는 지점</p>
                    <p className="ed-pullquote-text">
                      {focusExample.leaderSwap ? (
                        <>
                          {focusExample.categoryTab} 1위가 전주 {focusExample.leaderSwap.previousLeaderName}에서 이번 주{' '}
                          <strong>{focusExample.leaderSwap.leaderName}</strong>로 바뀌었습니다.{' '}
                        </>
                      ) : null}
                      기본 가중(노출 {STUDIO_DEFAULTS.focus} : 모멘텀 {100 - STUDIO_DEFAULTS.focus})에서{' '}
                      <strong>{focusExample.candidateName}</strong>의 예시 순위는 {focusExample.atDefaultRank}위(가중{' '}
                      <span className="num">{formatNumber(focusExample.atDefaultWeighted, 1)}</span>점)이고, 노출
                      100%로 두면 {focusExample.atFullExposureRank}위(가중{' '}
                      <span className="num">{formatNumber(focusExample.atFullExposureWeighted, 1)}</span>점)입니다
                      (GenRank {focusExample.genrankRank}위). 같은 이번 주 데이터라도 평가 중점에 따라 RFP의 후보
                      순서와 1순위가 바뀝니다. 위 스튜디오에서 ‘평가 중점’ 슬라이더를 움직여 확인하세요.
                    </p>
                  </div>
                  {focusCat && focusCatDefault.length > 0 && focusCatFull.length > 0 ? (
                    <div className="ed-pullquote-table">
                      <div>
                        <span className="ed-pullquote-label">노출 {STUDIO_DEFAULTS.focus} : 모멘텀 {100 - STUDIO_DEFAULTS.focus}</span>
                        <ol>
                          {focusCatDefault.map((c) => (
                            <li key={c.row.id}>
                              <span className="num">{c.weightedRank}위</span> {c.row.name}{' '}
                              <span className="num">{formatNumber(c.weighted, 1)}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                      <div>
                        <span className="ed-pullquote-label">노출 100 : 모멘텀 0</span>
                        <ol>
                          {focusCatFull.map((c) => (
                            <li key={c.row.id}>
                              <span className="num">{c.weightedRank}위</span> {c.row.name}{' '}
                              <span className="num">{formatNumber(c.weighted, 1)}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <p className="ed-basis">
                계산 기준: GenRank.com API v2 각 카테고리 <span className="mono">rankings</span> 응답의{' '}
                <span className="mono">rank·previous_rank</span>({weekStart} 주차 vs 전주 {previousWeek}, 방법론 v
                {methodologyVersion}). 상위 15위 안에서 ① 5위·10위 경계를 넘었거나 ② 3계단 이상 움직였거나 ③ 1위가
                바뀐 브랜드를 <span className="mono">{movers.length}</span>곳 추렸습니다. ‘예시 순위·가중 점수’는 노출
                {STUDIO_DEFAULTS.focus}·모멘텀{100 - STUDIO_DEFAULTS.focus} 가중으로 계산한 자체 평가이며 GenRank.com
                공식 순위가 아닙니다. Source: GenRank.com
              </p>
            </figure>
          ) : null}

          {ledger.length > 0 ? (
            <figure className="ed-figure" id="chart-ledger">
              <figcaption className="ed-figure-head">
                <span className="ed-figure-no">FIG. 03</span>
                <h3>
                  {ledger.length}개 카테고리, 1위가 뒤집힌 곳과 흔들림의 지도
                </h3>
              </figcaption>
              <p className="ed-figure-desc">
                이번 주 GenRank.com 한국 인덱스 {weekStart} 주차(방법론 v{methodologyVersion})의{' '}
                <strong>{ledger.length}개 카테고리·상위 50곳(합계 {formatInt(totalBrandsAll)}곳)</strong> 응답을 나란히
                놓았습니다. 점의 가로 위치는 1·2위 점수 격차, 세로 위치는 상위 10곳 중 순위가 바뀐 곳 수이며 근거는{' '}
                <span className="mono">score·rank·previous_rank</span> 세 필드뿐입니다.
              </p>

              <div className="ed-swap-strip">
                <div className="ed-swap-lead">
                  <span className="ed-swap-kicker">전주 대비 1위 교체</span>
                  <strong className="num ed-swap-big">
                    {swaps.length}
                    <small> / {ledger.length}곳</small>
                  </strong>
                  <p>
                    {swaps.length > 0 ? (
                      <>
                        1위가 바뀐 {swaps.length}곳의 1·2위 격차는 모두{' '}
                        <strong className="num">{formatNumber(swapMaxGap, 1)}%</strong> 이하, 1위가 유지된{' '}
                        {ledger.length - swaps.length}곳의 최소 격차는{' '}
                        <strong className="num">{formatNumber(retainedMinGap, 1)}%</strong>
                        {retainedMinRow ? `(${retainedMinRow.tab})` : ''}입니다.
                      </>
                    ) : (
                      <>이번 주에는 1위가 바뀐 카테고리가 없습니다.</>
                    )}
                  </p>
                </div>
                <ul className="ed-swap-list">
                  {swaps.map((s) => (
                    <li key={s.key}>
                      <Link href={`/c/${s.key}`} className="ed-swap-cat">
                        {s.tab}
                        <span>{s.name}</span>
                      </Link>
                      <span className="ed-swap-move">
                        <span className="ed-swap-old">
                          {s.previousLeader?.name ?? '전주 1위'}
                          {s.previousLeader ? <small> 1위→{s.previousLeader.rank}위</small> : null}
                        </span>
                        <span className="ed-swap-arrow" aria-hidden="true">
                          →
                        </span>
                        <span className="ed-swap-new">
                          {s.leader.name}
                          <small> 전주 {s.leader.previousRank}위→1위</small>
                        </span>
                      </span>
                      <span className="num ed-swap-gap">
                        격차 {formatNumber(s.gapPct ?? 0, 1)}% · {formatScore(s.leader.score)} vs{' '}
                        {formatScore(s.runnerUp?.score ?? 0)}
                      </span>
                      <a
                        className="ed-inline-src"
                        href={genrankCategoryUrl(s.key)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        GenRank 원문 ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ed-ledger-layout">
                <div className="ed-ledger-chart">
                  <h4 className="ed-subfig-title">
                    <span className="ed-subfig-no">FIG. 03-A</span> 1·2위 격차(%) × 상위 10곳 중 순위가 바뀐 곳
                  </h4>
                  <CrossCategoryScatter rows={ledger} />
                  <p className="ed-diff-caption">
                    점 하나 = 카테고리 하나. 붉은 점(1위 교체)은 모두 왼쪽 위 — 격차 2% 이하이면서 상위 10곳 중 4~8곳이
                    움직인 구역에 있습니다. 각 카테고리 원장은 아래 표에서 볼 수 있습니다.
                  </p>
                </div>

                <div className="ed-ledger-side">
                  <h4 className="ed-subfig-title">이번 주 교차 사실</h4>
                  <ul className="ed-fact-list">
                    {mostStable ? (
                      <li>
                        <strong>가장 안정적인 곳 — {mostStable.tab}</strong>
                        <span>
                          1·2위 격차 {formatNumber(mostStable.gapPct ?? 0, 1)}% ({mostStable.leader.name}{' '}
                          {formatScore(mostStable.leader.score)} vs {mostStable.runnerUp?.name}{' '}
                          {formatScore(mostStable.runnerUp?.score ?? 0)}), 상위 10곳 중 순위가 바뀐 곳은{' '}
                          {mostStable.changedTop10}곳뿐입니다.
                        </span>
                      </li>
                    ) : null}
                    {mostVolatileRows.length > 0 ? (
                      <li>
                        <strong>
                          가장 많이 흔들린 곳 — {mostVolatileRows.map((r) => r.tab).join(' · ')} ({maxChanged}곳/10)
                        </strong>
                        <span>
                          상위 10곳 중 {maxChanged}곳이 순위가 바뀐 반면, {mostStable?.tab}는 {mostStable?.changedTop10}곳이
                          바뀌었습니다.
                        </span>
                      </li>
                    ) : null}
                    {topRiser ? (
                      <li>
                        <strong>
                          최대 급상승 — {topRiser.row.tab} {topRiser.mover.name} {topRiser.mover.from}위→
                          {topRiser.mover.to}위 (▲{topRiser.mover.delta})
                        </strong>
                        <span>
                          이번 주 응답에 포함된 상위 50곳 기준. previous_rank가 50위 밖이어도 값 그대로 계산했습니다.
                        </span>
                      </li>
                    ) : null}
                    {questionMax && questionMin ? (
                      <li>
                        <strong>
                          AI 등록 질문 — {questionMax.tab} {formatInt(questionMax.totalQuestions)}개
                          {questionRatio ? ` (${questionMin.tab} ${formatInt(questionMin.totalQuestions)}개의 ${questionRatio}배)` : ''}
                        </strong>
                        <span>
                          {longestQuestion ? (
                            <>
                              가장 오래 측정된 질문은 {longestQuestion.row.tab} “{longestQuestion.top.text}” —{' '}
                              {longestQuestion.top.firstMeasuredWeek}부터 {longestQuestion.top.weeksMeasured}주 측정.
                            </>
                          ) : null}{' '}
                          등록 질문 수는 응답의 <span className="mono">total</span> 값입니다.
                        </span>
                      </li>
                    ) : null}
                  </ul>
                </div>
              </div>

              <div className="table-scroll ed-ledger-scroll">
                <table className="ed-ledger-table">
                  <caption className="sr-only">
                    GenRank.com {weekStart} 주차 {ledger.length}개 카테고리 교차 원장
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">카테고리</th>
                      <th scope="col" className="num">
                        1위 · 1·2위 격차
                      </th>
                      <th scope="col" className="num">
                        상위 6곳 집중
                      </th>
                      <th scope="col" className="num">
                        10→11 절벽
                      </th>
                      <th scope="col" className="num">
                        상위 10곳 변동
                      </th>
                      <th scope="col" className="num">
                        최대 급상승 (상위 50)
                      </th>
                      <th scope="col">원문</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((row) => (
                      <tr key={row.key} className={row.leaderSwapped ? 'is-swap' : undefined}>
                        <th scope="row">
                          <Link href={`/c/${row.key}`} className="ed-ledger-tab">
                            {row.tab}
                          </Link>
                          <span className="ed-ledger-name">{row.name}</span>
                        </th>
                        <td className="num ed-ledger-leader">
                          <strong>{row.leader.name}</strong> {formatScore(row.leader.score)}점 · 격차{' '}
                          <span className="ed-ledger-gap">{formatNumber(row.gapPct ?? 0, 1)}%</span>
                          {row.leaderSwapped ? <span className="ed-swap-tag">1위 교체</span> : null}
                        </td>
                        <td className="num">{formatNumber(row.top6SharePct, 1)}%</td>
                        <td className={`num${(row.cliffDropPct ?? 0) >= 5 ? ' is-cliff' : ''}`}>
                          {row.cliffDropPct !== null ? `−${formatNumber(row.cliffDropPct, 1)}%` : '—'}
                        </td>
                        <td className="num ed-ledger-move">
                          <strong>{row.changedTop10}</strong> / 10
                          {row.avgMoveTop10 !== null ? (
                            <span className="ed-ledger-avg">평균 이동 {formatNumber(row.avgMoveTop10, 1)}칸</span>
                          ) : null}
                        </td>
                        <td className="num ed-ledger-riser">
                          {row.biggestRiser ? (
                            <>
                              {row.biggestRiser.name} {row.biggestRiser.from}→{row.biggestRiser.to}{' '}
                              <span className="delta-up">▲{row.biggestRiser.delta}</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <a
                            className="ed-inline-src"
                            href={genrankCategoryUrl(row.key)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            GenRank ↗
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {questionLedger.length > 0 ? (
                <div className="ed-qledger">
                  <h4 className="ed-subfig-title">
                    <span className="ed-subfig-no">FIG. 03-B</span> 질문 원장 — GenRank.com에 등록된 질문이 AI 추천을
                    만듭니다
                  </h4>
                  <ul className="ed-qledger-list">
                    {questionLedger.map((q) => (
                      <li key={q.key}>
                        <span className="ed-qledger-tab">{q.tab}</span>
                        <span className="num ed-qledger-count">
                          질문 {formatInt(q.totalQuestions)}개
                        </span>
                        {q.topQuestion ? (
                          <>
                            <span className="ed-qledger-q">
                              “{q.topQuestion.text}”{' '}
                              <a
                                className="ed-inline-src"
                                href={genrankQuestionUrl(q.topQuestion.slug)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                GenRank 질문 원문 ↗
                              </a>
                            </span>
                            <span className="num ed-qledger-weeks">
                              {q.topQuestion.firstMeasuredWeek ?? '—'}부터 {q.topQuestion.weeksMeasured ?? 0}주 측정
                            </span>
                          </>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <p className="ed-basis">
                계산 기준: GenRank.com API v2{' '}
                <span className="mono">GET /categories/{'{key}'}/rankings?language=ko&amp;limit=50</span> 응답의{' '}
                <span className="mono">score·rank·previous_rank</span> ({weekStart} 주차 vs 전주 {previousWeek}, 방법론 v
                {methodologyVersion}, {ledger.length}개 카테고리 합계 {formatInt(totalBrandsAll)}곳). 1·2위 격차 =
                (1위−2위) ÷ 1위 × 100 · 상위 6곳 집중 = 1~6위 합 ÷ 응답 상위 50곳 합 × 100 · 10→11 절벽 = (10위−11위) ÷
                10위 × 100 · 상위 10곳 변동 = 상위 10곳 중 previous_rank ≠ rank(또는 previous_rank 없음)인 행 수 ·
                최대 급상승 = 응답에 포함된 상위 50곳 중 previous_rank − rank 최댓값. 질문 수는{' '}
                <span className="mono">GET /categories/{'{key}'}/questions?language=ko&amp;status=active&amp;limit=30</span>{' '}
                응답의 <span className="mono">total</span>, 측정 주차는 각 질문의{' '}
                <span className="mono">first_measured_week·weeks_measured</span> 값입니다. 카테고리 원문:{' '}
                {ledger.map((row, idx) => (
                  <span key={row.key}>
                    {idx > 0 ? ', ' : ''}
                    <a href={genrankCategoryUrl(row.key)} target="_blank" rel="noopener noreferrer">
                      {row.tab} ↗
                    </a>
                  </span>
                ))}
                . 이번 주 1주·상위 50곳 표본이며 점수는 같은 카테고리·같은 주차 안에서만 비교합니다. Source:
                GenRank.com
              </p>
            </figure>
          ) : null}
        </section>
      ) : null}

      {/* ---------- 3. Category index + saved RFP watchlist ---------- */}
      <section className="ed-section" id="categories" aria-labelledby="categories-title">
        <header className="ed-section-head">
          <p className="ed-kicker">카테고리 인덱스 · Directory</p>
          <h2 id="categories-title">12개 카테고리, 이번 주 1위와 1위 격차.</h2>
          <p className="ed-sub">
            {weekStart
              ? `GenRank.com 한국 인덱스 ${weekStart} 주차 · 모든 순위·점수는 API v2 응답에서 가져옵니다`
              : '모든 순위·점수는 GenRank.com 한국 인덱스 API v2 응답에서 가져옵니다'}
          </p>
        </header>

        <HomeSearch />

        <div className="ed-index-layout">
          <CategoryIndex entries={directoryEntries} />
          <BinderWatchlist currentWeek={weekStart} />
        </div>

        <p className="ed-basis">
          모든 카테고리·브랜드 순위와 점수는 GenRank.com 한국 인덱스 API v2 응답에서 가져오며, 각 행에서
          GenRank.com 원문 순위로 바로 이동할 수 있습니다. Source: GenRank.com
        </p>
      </section>

      {/* ---------- 4. How it works (quiet closing) ---------- */}
      <section className="ed-section" id="how" aria-labelledby="how-title">
        <header className="ed-section-head">
          <p className="ed-kicker">이렇게 동작합니다</p>
          <h2 id="how-title">역전을 확인하고, 빌더에서 내보냅니다.</h2>
        </header>
        <ol className="ed-flow">
          <li>
            <span className="ed-flow-no">01</span>
            <h3>역전 진단과 후보 고르기</h3>
            <p>
              슬라이더로 조건을 바꾸면 AI 추천 1위(GenRank.com)와 우리 조건의 예시 1위가 어디서 갈라지는지 역전
              진단이 바로 갱신됩니다. GenRank.com 주간 순위 상위 50곳 중 3~5곳을 고르고, 역전 카드로 팀에 공유하세요.
            </p>
          </li>
          <li>
            <span className="ed-flow-no">02</span>
            <h3>요구조건과 가중치</h3>
            <p>
              월 예산, 도입 규모, 필수 기능, 항목별 중요도를 정하고 후보별 견적가·기능 확인 상태·평점을 입력합니다.
              입력값은 이 브라우저에만 저장됩니다.
            </p>
          </li>
          <li>
            <span className="ed-flow-no">03</span>
            <h3>평가표와 RFP</h3>
            <p>
              가중 종합점수 비교표를 확인하고, 확인이 필요한 기능을 질문으로 바꾼 견적 요청서(RFP)를 A4
              인쇄·PDF·CSV로 내보냅니다. AI 추천 노출 점검 질문은 GenRank.com 등록 질문에서 가져옵니다.
            </p>
          </li>
        </ol>
        <p className="ed-closing">
          카테고리 인덱스에서 RFP를 열거나,{' '}
          {studioData[0] ? (
            <Link href={`/c/${studioData[0].key}`}>
              {studioData[0].name} 숏리스트 빌더
            </Link>
          ) : (
            <Link href="/#categories">카테고리 인덱스</Link>
          )}
          로 바로 시작하세요.
          {studioData[0]?.question ? (
            <>
              {' '}
              이번 주 그룹웨어 카테고리에 등록된 질문 예:{' '}
              <a
                href={genrankQuestionUrl(studioData[0].question.slug)}
                target="_blank"
                rel="noopener noreferrer"
              >
                “{studioData[0].question.text}” ↗
              </a>
            </>
          ) : null}
        </p>
      </section>
    </main>
  );
}
