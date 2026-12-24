import { formatNumber, formatScore } from '@/lib/format';
import type { CliffCategory } from '@/lib/reading';

interface Props {
  category: CliffCategory;
}

const BASELINE_Y = 108;
const PLOT_H = 82;
const BAR_W = 18;
const GAP = 10;
const X0 = 16;

/**
 * Inline SVG small-multiple: the category's top 11 GenRank scores, normalised so the
 * #1 brand equals 100. Bars 1–6 are the "top-6 cluster", 7–10 sand, and the 11th bar
 * carries the 10→11 cliff annotation when the drop is meaningful (≥5%).
 */
export function CliffBarsSvg({ category }: Props) {
  const { bars, cliffDropPct } = category;
  const hasCliff = cliffDropPct !== null && cliffDropPct >= 5;

  const label = `${category.name}: 1위 ${category.leader.name} ${formatScore(category.leader.score)}점을 100으로 둔 상위 ${bars.length}곳의 상대 점수 막대그래프. 상위 6곳이 상위 50곳 점수 합의 ${formatNumber(category.top6SharePct, 1)}%, 10위에서 11위로 ${cliffDropPct !== null ? formatNumber(cliffDropPct, 1) + '%' : '—'} 하락.`;

  return (
    <svg
      className="ed-cliff-svg"
      viewBox="0 0 330 130"
      role="img"
      aria-label={label}
      xmlns="http://www.w3.org/2000/svg"
    >
      <line x1={8} y1={BASELINE_Y} x2={322} y2={BASELINE_Y} stroke="#c5bfae" strokeWidth={1} />

      {bars.map((bar, i) => {
        const x = X0 + i * (BAR_W + GAP);
        const h = Math.max(2, (bar.norm / 100) * PLOT_H);
        const y = BASELINE_Y - h;
        const fill = i < 6 ? '#1c4532' : i < 10 ? '#c9bb98' : '#ece6d8';
        const stroke = i === 10 ? '#b3aa94' : 'none';
        const isFirst = i === 0;
        const isLast = i === bars.length - 1;
        return (
          <g key={bar.rank}>
            <rect
              x={x}
              y={y}
              width={BAR_W}
              height={h}
              fill={fill}
              stroke={stroke}
              strokeWidth={i === 10 ? 1 : 0}
            />
            {isFirst ? (
              <text
                x={x + BAR_W / 2}
                y={y - 4}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={700}
                fill="#1c4532"
              >
                100
              </text>
            ) : null}
            {isLast ? (
              <text
                x={x + BAR_W / 2}
                y={y - 4}
                textAnchor="middle"
                fontSize={8.5}
                fill="#8a877d"
              >
                {formatNumber(bar.norm, 0)}
              </text>
            ) : null}
            <text
              x={x + BAR_W / 2}
              y={BASELINE_Y + 12}
              textAnchor="middle"
              fontSize={8.5}
              fill={isLast ? '#8b2e25' : '#8a877d'}
            >
              {bar.rank}
            </text>
          </g>
        );
      })}

      {hasCliff ? (
        <g>
          <line
            x1={X0 + 9 * (BAR_W + GAP) + BAR_W + GAP / 2}
            y1={14}
            x2={X0 + 9 * (BAR_W + GAP) + BAR_W + GAP / 2}
            y2={BASELINE_Y}
            stroke="#8b2e25"
            strokeWidth={1}
            strokeDasharray="2 3"
            opacity={0.55}
          />
          <text
            x={322}
            y={13}
            textAnchor="end"
            fontSize={9.5}
            fontWeight={700}
            fill="#8b2e25"
          >
            ▼ {formatNumber(cliffDropPct ?? 0, 1)}%
          </text>
        </g>
      ) : null}
    </svg>
  );
}
