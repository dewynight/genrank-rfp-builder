import { TopBarsSvg } from '@/components/v3/TopBarsSvg';
import { formatInt, formatNumber, formatScore } from '@/lib/format';
import type { CategoryInsight } from '@/lib/insights';
import type { RankingRow } from '@/lib/types';
import { genrankCategoryUrl } from '@/lib/urls';

interface Props {
  insight: CategoryInsight;
  /** Current week's ranked rows (top 50) — drawn as the inline SVG score strip. */
  rows?: RankingRow[];
}

/**
 * Category page "이번 주 데이터 읽기" — an editorial ledger (hairline columns, no card
 * boxes) plus a slim inline SVG strip of the top-10 score shape. Every figure comes from
 * the same GenRank.com API v2 response that feeds the builder (server-rendered).
 */
export function CategoryInsightCards({ insight, rows }: Props) {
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
    <section className="ed-cat-read no-print" aria-labelledby="insight-title">
      <header className="ed-cat-read-head">
        <p className="ed-kicker">이번 주 데이터 읽기</p>
        <span className="ed-cat-read-sub">
          {weekStart} 주차 · 방법론 v{methodologyVersion} · 전체 {formatInt(totalBrands)}곳 중 상위 {shownRows}곳 ·
          전주 {previousWeek}
        </span>
      </header>

      <div className="ed-cat-ledger">
        <div className="ed-cat-cell">
          <div className="ed-cat-k">1위 vs 2~5위 격차</div>
          <div className="ed-cat-v num">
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

        <div className="ed-cat-cell">
          <div className="ed-cat-k">상위 5곳 · 10곳 집중도</div>
          <div className="ed-cat-v num">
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
          </p>
        </div>

        <div className="ed-cat-cell">
          <div className="ed-cat-k">10위 → 11위 절벽</div>
          <div className={`ed-cat-v num${cliff && cliff.dropPct >= 5 ? ' is-cliff' : ''}`}>
            {cliff ? (
              <>
                −{formatNumber(cliff.dropPct, 1)}
                <small>%</small>
              </>
            ) : (
              '—'
            )}
          </div>
          <p>
            {cliff
              ? `10위 ${cliff.upper.name}(${formatScore(cliff.upper.score)})에서 11위 ${cliff.lower.name}(${formatScore(cliff.lower.score)})로 넘어갈 때 점수가 ${formatNumber(cliff.dropPct, 1)}% 떨어집니다.`
              : '10위·11위 데이터가 없습니다.'}
          </p>
        </div>

        <div className="ed-cat-cell">
          <div className="ed-cat-k">이번 주 순위 변동</div>
          <div className="ed-cat-v num">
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

      {rows && rows.length > 0 ? (
        <div className="ed-cat-strip">
          <div className="ed-cat-strip-head">
            <span className="ed-cat-strip-title">상위 10곳 상대 점수 — 1위 {leader.name} = 100</span>
            <span className="ed-cat-strip-legend" aria-hidden="true">
              <i style={{ background: '#1c4532' }} />
              1~5위
              <i style={{ background: '#c9bb98', marginLeft: 10 }} />
              6~10위
            </span>
          </div>
          <TopBarsSvg rows={rows} />
        </div>
      ) : null}

      <p className="insight-basis">
        계산 기준: GenRank.com API v2{' '}
        <span className="mono">GET /categories/{key}/rankings?language=ko&amp;limit=50</span> 응답의{' '}
        <span className="mono">score</span>·<span className="mono">rank</span>·<span className="mono">previous_rank</span>{' '}
        값 그대로. {weekStart} 주차(방법론 v{methodologyVersion}), 전주 {previousWeek}, 전체 {formatInt(totalBrands)}곳
        중 상위 {shownRows}곳 기준이며 점수는 같은 카테고리·같은 주차 안에서만 비교합니다. 데이터 출처:{' '}
        <a href={genrankCategoryUrl(key)} target="_blank" rel="noopener noreferrer">
          {name} GenRank 원문 순위 ↗
        </a>
      </p>
    </section>
  );
}
