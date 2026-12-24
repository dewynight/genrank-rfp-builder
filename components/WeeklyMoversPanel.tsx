import Link from 'next/link';

import { collectWeeklyMovers, type CategoryInsight, type RankChange } from '@/lib/insights';
import { genrankEntityUrl } from '@/lib/urls';

interface Props {
  insights: CategoryInsight[];
}

function deltaLabel(change: RankChange): string {
  if (change.direction === 'new') return 'NEW';
  if (change.direction === 'up') return `▲${change.delta}`;
  if (change.direction === 'down') return `▼${Math.abs(change.delta)}`;
  return '—';
}

/**
 * Home page weekly rank-change tracker. Uses each category's real `previous_rank`
 * field; when nothing moved it says so plainly instead of inventing a change.
 */
export function WeeklyMoversPanel({ insights }: Props) {
  const valid = insights.filter((i) => i.shownRows > 0);
  if (valid.length === 0) return null;
  const movers = collectWeeklyMovers(valid, 8);
  const week = valid[0].weekStart;
  const prevWeek = valid[0].previousWeek;
  const totalMovedTop10 = valid.reduce(
    (sum, i) => sum + i.movedTop10.filter((m) => m.direction !== 'flat').length,
    0,
  );
  const maxMove = movers.reduce((m, x) => Math.max(m, Math.abs(x.delta)), 0);

  return (
    <div className="panel" aria-labelledby="movers-title">
      <div className="panel-head">
        <div>
          <h3 id="movers-title">주간 변동 추적</h3>
          <p className="panel-note">
            {week} 주차 vs 전주 {prevWeek} · 상위 10위 안에서 순위가 바뀐 브랜드
          </p>
        </div>
        <span className="tag tag-accent">매주 일요일 갱신</span>
      </div>

      <div className="mover-summary">
        {valid.map((ins) => (
          <span key={ins.key} className="mover-chip">
            {ins.name}{' '}
            <strong className="num">
              <span className="delta-up">▲{ins.upCount + ins.newCount}</span>{' '}
              <span className="delta-down">▼{ins.downCount}</span>
            </strong>
          </span>
        ))}
      </div>

      {movers.length === 0 ? (
        <p className="panel-note" style={{ marginTop: 12 }}>
          이번 주에는 비교한 {valid.length}개 카테고리의 상위 10위 안에서 순위가 바뀐 브랜드가 없습니다. 변동 폭
          0위로 안정적입니다. (전주 {prevWeek} 대비)
        </p>
      ) : (
        <>
          <ul className="mover-list">
            {movers.map((m) => (
              <li key={`${m.categoryKey}-${m.row.id}`}>
                <span className="mover-cat">{m.categoryName}</span>
                <span className="mover-brand">
                  <Link href={`/b/${m.row.id}`} style={{ fontWeight: 600, textDecoration: 'none' }}>
                    {m.row.name}
                  </Link>
                  <span className="cell-sub">
                    전주 {m.from !== null ? `${m.from}위` : '순위권 밖'} → 이번 주 {m.to}위 ·{' '}
                    <a
                      href={genrankEntityUrl(m.row.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-source"
                    >
                      GenRank 리포트 ↗
                    </a>
                  </span>
                </span>
                <span className={`mover-delta delta-${m.direction}`}>{deltaLabel(m)}</span>
              </li>
            ))}
          </ul>
          <p className="insight-basis">
            {week} 주차 상위 10위 기준 · 변동 {totalMovedTop10}곳 · 최대 변동 폭 {maxMove}위. 계산 기준:
            GenRank.com API v2 각 카테고리 rankings 응답의 rank·previous_rank(방법론 v{valid[0].methodologyVersion},
            전주 {prevWeek}). 상위 50곳 전체로 보면{' '}
            {valid.map((ins, idx) => (
              <span key={ins.key}>
                {idx > 0 ? ' · ' : ''}
                {ins.name} {ins.upCount + ins.downCount + ins.newCount}곳
              </span>
            ))}
            가 전주와 순위가 다릅니다.
          </p>
        </>
      )}
    </div>
  );
}
