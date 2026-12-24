import Link from 'next/link';

import { formatNumber, formatScore } from '@/lib/format';
import type { CategoryInsight } from '@/lib/insights';
import type { CuratedCategory } from '@/lib/presets';
import { genrankCategoryUrl } from '@/lib/urls';

export interface DirectoryEntry {
  cat: CuratedCategory;
  insight: CategoryInsight | null;
}

interface Props {
  entries: DirectoryEntry[];
}

/**
 * Editorial index of the curated categories — a ledger list (hairline rows) instead
 * of a card grid. Each row carries the live GenRank #1, the gap to #2, and both the
 * GenRank.com source link and the RFP builder entry point.
 */
export function CategoryIndex({ entries }: Props) {
  return (
    <ol className="ed-index" aria-label="카테고리 인덱스">
      {entries.map(({ cat, insight }, index) => {
        const leader = insight?.leader ?? null;
        const gap = insight?.gapToSecondPct ?? null;
        const name = insight?.name ?? cat.name;
        return (
          <li key={cat.key} className="ed-index-row">
            <span className="ed-index-no num" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className="ed-index-main">
              <span className="ed-index-group">{cat.group}</span>
              <Link href={`/c/${cat.key}`} className="ed-index-name">
                {name}
              </Link>
              <span className="ed-index-blurb">{cat.blurb}</span>
            </div>
            <div className="ed-index-leader">
              {leader && insight ? (
                <>
                  <strong>
                    1위 {leader.name}{' '}
                    <span className="num ed-index-score">{formatScore(leader.score)}점</span>
                  </strong>
                  <span>
                    {gap !== null ? `2위와 ${formatNumber(gap, 1)}% 차` : '2위 데이터 없음'} · 전체{' '}
                    {formatNumber(insight.totalBrands, 0)}곳
                  </span>
                </>
              ) : (
                <span className="faint">순위 데이터를 불러오지 못했습니다 · GenRank 원문에서 확인</span>
              )}
            </div>
            <div className="ed-index-actions">
              <a
                className="ed-textlink"
                href={genrankCategoryUrl(cat.key)}
                target="_blank"
                rel="noopener noreferrer"
              >
                GenRank 원문 ↗
              </a>
              <Link className="ed-open" href={`/c/${cat.key}`}>
                RFP 열기 →
              </Link>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
