import Link from 'next/link';

import { formatInt, formatNumber, formatScore } from '@/lib/format';
import { summarizeCategories, type CategoryInsight } from '@/lib/insights';
import { genrankCategoryUrl } from '@/lib/urls';

interface Props {
  insights: CategoryInsight[];
}

/**
 * Home page "데이터의 새 쓰임" section: a side-by-side comparison of real weekly
 * GenRank.com categories. Every figure is computed in lib/insights.ts from the API
 * response and printed with its calculation basis and the GenRank.com source link.
 */
export function HomeInsightsSection({ insights }: Props) {
  const valid = insights.filter((i) => i.leader);
  if (valid.length === 0) return null;
  const summary = summarizeCategories(valid);
  const byKey = new Map(valid.map((i) => [i.key, i]));
  const first = valid[0];
  const compared = valid.length;

  return (
    <section className="section" id="insights" aria-labelledby="insights-title">
      <div className="section-head">
        <h2 id="insights-title">이번 주 데이터 인사이트</h2>
        <span className="sub">
          {first.weekStart} 주차 · 방법론 v{first.methodologyVersion} · {compared}개 카테고리 실제 응답에서 계산
        </span>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <h3 style={{ fontSize: 16 }}>카테고리별 1위 경쟁과 점수 집중도</h3>
            <p className="panel-note">
              GenRank.com API v2 주간 순위 응답의 원점수(score)와 전주 순위(previous_rank)만으로 계산했습니다.
            </p>
          </div>
          <span className="tag tag-accent">Source: GenRank.com</span>
        </div>

        <div className="table-scroll">
          <table className="table table-compact insight-table">
            <thead>
              <tr>
                <th>카테고리</th>
                <th>이번 주 1위</th>
                <th className="num">1위 점수</th>
                <th className="num">1위 vs 2위 격차</th>
                <th className="num">상위 5곳 집중도</th>
                <th className="num">상위 10곳 집중도</th>
                <th>GenRank.com</th>
              </tr>
            </thead>
            <tbody>
              {valid.map((ins) => (
                <tr key={ins.key}>
                  <td>
                    <Link href={`/c/${ins.key}`} style={{ fontWeight: 600, textDecoration: 'none' }}>
                      {ins.name}
                    </Link>
                    <span className="cell-sub">
                      전체 {formatInt(ins.totalBrands)}곳 중 상위 {ins.shownRows}곳
                    </span>
                  </td>
                  <td>
                    {ins.leader ? (
                      <>
                        <Link href={`/b/${ins.leader.id}`} style={{ textDecoration: 'none' }}>
                          {ins.leader.name}
                        </Link>
                        <span className="cell-sub">
                          <span className={`delta-${ins.movedTop10.find((m) => m.row.id === ins.leader?.id)?.direction ?? 'flat'}`}>
                            {ins.leader.previous_rank !== null
                              ? ins.leader.previous_rank === ins.leader.rank
                                ? '전주와 동일'
                                : `전주 ${ins.leader.previous_rank}위 → ${ins.leader.rank}위`
                              : '신규 진입'}
                          </span>
                        </span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="num">{ins.leader ? formatScore(ins.leader.score) : '—'}</td>
                  <td className="num">{ins.gapToSecondPct !== null ? `${formatNumber(ins.gapToSecondPct, 1)}%` : '—'}</td>
                  <td className="num">{ins.top5SharePct !== null ? `${formatNumber(ins.top5SharePct, 1)}%` : '—'}</td>
                  <td className="num">{ins.top10SharePct !== null ? `${formatNumber(ins.top10SharePct, 1)}%` : '—'}</td>
                  <td>
                    <a
                      className="icon-link"
                      href={genrankCategoryUrl(ins.key)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      GenRank 원문 순위 ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="insight-bullets">
          {summary.tightest && summary.widest ? (
            <>
              <p>
                <strong>가장 치열한 1위 경쟁 — {summary.tightest.categoryName}.</strong>{' '}
                {summary.tightest.leaderName}({formatScore(summary.tightest.leaderScore)}점)과 2위{' '}
                {byKey.get(summary.tightest.categoryKey)?.runnerUp?.name}(
                {formatScore(byKey.get(summary.tightest.categoryKey)?.runnerUp?.score ?? 0)}점)의 격차가{' '}
                {formatNumber(summary.tightest.metric, 1)}%뿐입니다.{' '}
                <Link href={`/c/${summary.tightest.categoryKey}`}>숏리스트 만들기 →</Link>
              </p>
              <p>
                <strong>가장 큰 1위 격차 — {summary.widest.categoryName}.</strong> 1위{' '}
                {summary.widest.leaderName}이 {formatNumber(summary.widest.metric, 1)}% 앞서 있어, 상위권 안에서도
                후보 간 AI 노출 차이가 큽니다.
              </p>
            </>
          ) : null}
          {summary.mostConcentrated && summary.leastConcentrated ? (
            <p>
              <strong>점수 집중도 최고 — {summary.mostConcentrated.categoryName}.</strong> 상위 {compared}개
              카테고리 중 상위 5곳이 상위 50곳 점수 합의 {formatNumber(summary.mostConcentrated.metric, 1)}%를
              차지합니다. 가장 낮은 곳은 {summary.leastConcentrated.categoryName}(
              {formatNumber(summary.leastConcentrated.metric, 1)}%)로, 상위권 밖 후보도 비교할 여지가 더 큽니다.
            </p>
          ) : null}
        </div>

        <p className="insight-basis">
          계산 기준: GenRank.com API v2{' '}
          <span className="mono">GET /categories/{'{key}'}/rankings?language=ko&amp;limit=50</span> 응답(각 카테고리{' '}
          {first.weekStart} 주차, 방법론 v{first.methodologyVersion}). 1위 vs 2위 격차 = (1위 score − 2위 score) ÷ 1위
          score × 100 · 집중도 = 상위 5곳(또는 10곳) score 합 ÷ 표시된 상위 50곳 score 합 × 100. 비교 카테고리:{' '}
          {valid.map((ins, idx) => (
            <span key={ins.key}>
              {idx > 0 ? ', ' : ''}
              <a href={genrankCategoryUrl(ins.key)} target="_blank" rel="noopener noreferrer">
                {ins.name} 원문 ↗
              </a>
            </span>
          ))}
          . 점수는 같은 카테고리·같은 주차 안에서만 비교합니다.
        </p>
      </div>
    </section>
  );
}
