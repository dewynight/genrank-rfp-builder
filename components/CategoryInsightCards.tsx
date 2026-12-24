import { formatInt, formatNumber, formatScore } from '@/lib/format';
import type { CategoryInsight } from '@/lib/insights';
import { genrankCategoryUrl } from '@/lib/urls';

interface Props {
  insight: CategoryInsight;
}

/**
 * Category-level insight cards rendered on /c/[key] straight from the same
 * GenRank.com API v2 response that feeds the builder (server-rendered, no client JS).
 */
export function CategoryInsightCards({ insight }: Props) {
  const {
    key,
    name,
    weekStart,
    previousWeek,
    methodologyVersion,
    totalBrands,
    shownRows,
    leader,
    runnerUp,
    fifth,
    gapToSecondPct,
    gapToFifthPct,
    top5SharePct,
    top10SharePct,
    cliff,
    upCount,
    downCount,
    flatCount,
    newCount,
    topGainers,
    topLosers,
  } = insight;

  if (!leader) return null;

  return (
    <section className="section insight-section no-print" aria-labelledby="insight-title">
      <div className="section-head" style={{ marginBottom: 12 }}>
        <h2 id="insight-title" style={{ fontSize: 17 }}>
          이번 주 데이터 인사이트
        </h2>
        <span className="sub">
          {weekStart} 주차 · 방법론 v{methodologyVersion} · 전체 {formatInt(totalBrands)}곳 중 상위 {shownRows}곳
        </span>
      </div>

      <div className="insight-grid">
        <div className="insight-card">
          <div className="insight-label">1위 vs 2~5위 점수 격차</div>
          <div className="insight-value num">
            {gapToSecondPct !== null ? (
              <>
                {formatNumber(gapToSecondPct, 1)}
                <small>%</small>
              </>
            ) : (
              '—'
            )}
          </div>
          <p>
            {runnerUp
              ? `1위 ${leader.name} ${formatScore(leader.score)}점은 2위 ${runnerUp.name} ${formatScore(runnerUp.score)}점보다 ${formatNumber(gapToSecondPct ?? 0, 1)}% 높습니다.`
              : '2위 데이터가 없습니다.'}
            {fifth && gapToFifthPct !== null
              ? ` 5위 ${fifth.name}(${formatScore(fifth.score)}점)과는 ${formatNumber(gapToFifthPct, 1)}% 차이입니다.`
              : ''}
          </p>
        </div>

        <div className="insight-card">
          <div className="insight-label">상위 5곳 · 10곳 점수 집중도</div>
          <div className="insight-value num">
            {top5SharePct !== null ? (
              <>
                {formatNumber(top5SharePct, 1)}
                <small>%</small>
              </>
            ) : (
              '—'
            )}
          </div>
          <p>
            상위 {shownRows}곳 점수 합 {formatNumber(insight.shownSum, 1)}점 중 상위 5곳이{' '}
            {formatNumber(top5SharePct ?? 0, 1)}%, 상위 10곳이 {formatNumber(top10SharePct ?? 0, 1)}%를 차지합니다.
            {cliff
              ? ` 10위 ${cliff.upper.name}(${formatScore(cliff.upper.score)})에서 11위 ${cliff.lower.name}(${formatScore(cliff.lower.score)})로 넘어갈 때 점수가 ${formatNumber(cliff.dropPct, 1)}% 떨어집니다.`
              : ''}
          </p>
        </div>

        <div className="insight-card">
          <div className="insight-label">이번 주 순위 변동</div>
          <div className="insight-value num">
            {upCount + downCount + newCount}
            <small>곳 변동</small>
          </div>
          <p>
            상위 {shownRows}곳 중 <span className="delta-up">▲ 상승 {upCount}곳</span> ·{' '}
            <span className="delta-down">▼ 하락 {downCount}곳</span> ·{' '}
            <span className="delta-new">신규 {newCount}곳</span> ·{' '}
            <span className="delta-flat">변동 없음 {flatCount}곳</span>
            {upCount + downCount + newCount === 0
              ? ' — 이번 주에는 순위가 바뀐 브랜드가 없어 안정적입니다.'
              : topGainers.length > 0 || topLosers.length > 0
                ? ` (${[
                    ...topGainers.map((c) => `${c.row.name} ▲${c.delta}`),
                    ...topLosers.map((c) => `${c.row.name} ▼${Math.abs(c.delta)}`),
                  ].join(', ')})`
                : ''}
          </p>
        </div>
      </div>

      <p className="insight-basis">
        계산 기준: GenRank.com API v2 <span className="mono">GET /categories/{key}/rankings?language=ko&amp;limit=50</span>{' '}
        응답의 <span className="mono">score</span>·<span className="mono">rank</span>·
        <span className="mono">previous_rank</span> 값 그대로. {weekStart} 주차(방법론 v{methodologyVersion}), 전주{' '}
        {previousWeek}, 전체 {formatInt(totalBrands)}곳 중 상위 {shownRows}곳 기준이며 점수는 같은 카테고리·같은
        주차 안에서만 비교합니다. 데이터 출처:{' '}
        <a href={genrankCategoryUrl(key)} target="_blank" rel="noopener noreferrer">
          {name} GenRank 원문 순위 ↗
        </a>
      </p>
    </section>
  );
}
