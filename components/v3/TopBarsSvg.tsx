import { formatNumber } from '@/lib/format';
import type { RankingRow } from '@/lib/types';

interface Props {
  /** Ranked rows (rank ascending). The first 10 are drawn. */
  rows: RankingRow[];
}

const W = 600;
const H = 96;
const BASE = 76;
const MAX_H = 58;
const BAR_W = 40;
const GAP = 14;
const X0 = 37;

/**
 * Slim inline SVG strip for the category page: the top 10 GenRank scores with #1 = 100.
 * Bars 1–5 use the deep green accent, 6–10 the sand tone.
 */
export function TopBarsSvg({ rows }: Props) {
  const top = rows.slice().sort((a, b) => a.rank - b.rank).slice(0, 10);
  const leader = top[0];
  if (!leader || leader.score <= 0) return null;

  const label = `상위 10곳의 상대 점수 막대그래프: 1위 ${leader.name} ${formatNumber(leader.score, 1)}점을 100으로 둔 값.`;

  return (
    <svg
      className="ed-topbars-svg"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
      xmlns="http://www.w3.org/2000/svg"
    >
      <line x1={16} y1={BASE} x2={W - 16} y2={BASE} stroke="#c5bfae" strokeWidth={1} />
      {top.map((row, i) => {
        const norm = Math.max(0, Math.min(100, (row.score / leader.score) * 100));
        const h = Math.max(2, (norm / 100) * MAX_H);
        const x = X0 + i * (BAR_W + GAP);
        const fill = i < 5 ? '#1c4532' : '#c9bb98';
        return (
          <g key={row.id}>
            <rect x={x} y={BASE - h} width={BAR_W} height={h} fill={fill} />
            <text
              x={x + BAR_W / 2}
              y={BASE + 12}
              textAnchor="middle"
              fontSize={10}
              fill="#8a877d"
            >
              {row.rank}
            </text>
            {i === 0 || i === top.length - 1 ? (
              <text
                x={x + BAR_W / 2}
                y={BASE - h - 4}
                textAnchor="middle"
                fontSize={9.5}
                fontWeight={i === 0 ? 700 : 400}
                fill={i === 0 ? '#1c4532' : '#8a877d'}
              >
                {formatNumber(norm, 0)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
