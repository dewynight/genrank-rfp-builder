import { formatNumber } from '@/lib/format';
import type { CategoryLedgerRow } from '@/lib/reading';

interface Props {
  rows: CategoryLedgerRow[];
}

const W = 920;
const H = 470;
const PAD = { l: 70, r: 46, t: 46, b: 64 };
const X_MAX = 40; // 1위–2위 격차 (%)
const Y_MAX = 10; // 상위 10곳 중 순위가 바뀐 곳

function px(gapPct: number): number {
  const v = Math.min(X_MAX, Math.max(0, gapPct));
  return PAD.l + (v / X_MAX) * (W - PAD.l - PAD.r);
}

function py(changed: number): number {
  const v = Math.min(Y_MAX, Math.max(0, changed));
  return H - PAD.b - (v / Y_MAX) * (H - PAD.t - PAD.b);
}

/**
 * Label offsets tuned for this week's 13 real points so no two labels collide.
 * Keys are category keys; a fallback offset is used for unseen categories.
 */
const LABEL_OFFSET: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
  'software-productivity-groupware': { dx: 0, dy: -13, anchor: 'middle' },
  'software-marketing': { dx: 11, dy: 4, anchor: 'start' },
  'software-security': { dx: 11, dy: 4, anchor: 'start' },
  'software-productivity-projects': { dx: 11, dy: 4, anchor: 'start' },
  'software-hr': { dx: 11, dy: 4, anchor: 'start' },
  'software-marketing-crm': { dx: 11, dy: 4, anchor: 'start' },
  'software-data': { dx: 11, dy: 4, anchor: 'start' },
  'software-finance': { dx: 11, dy: 4, anchor: 'start' },
  'software-ecommerce-platforms': { dx: 11, dy: 4, anchor: 'start' },
  'software-ecommerce-sitebuilders': { dx: 11, dy: 4, anchor: 'start' },
  'software-ecommerce-pos': { dx: 11, dy: 4, anchor: 'start' },
  'software-support': { dx: 0, dy: -13, anchor: 'middle' },
  'software-ai': { dx: -11, dy: 4, anchor: 'end' },
};

/**
 * FIG.03-A — inline SVG scatter: x = 1st–2nd score gap (%), y = how many of the top-10
 * brands changed rank week over week. Each point is one of the 13 categories in this
 * week's real GenRank.com responses. Vermilion = the #1 seat changed hands.
 */
export function CrossCategoryScatter({ rows }: Props) {
  if (rows.length === 0) return null;
  const plotted = rows.filter((r) => r.gapPct !== null);
  if (plotted.length === 0) return null;

  const swaps = plotted.filter((r) => r.leaderSwapped);
  const label = `1·2위 격차와 상위 10곳 변동 산점도: ${plotted
    .map(
      (r) =>
        `${r.tab} 격차 ${formatNumber(r.gapPct ?? 0, 1)}%, 상위 10곳 중 ${r.changedTop10}곳 변동${
          r.leaderSwapped ? ' (1위 교체)' : ''
        }`,
    )
    .join(', ')}. 1위 교체 ${swaps.length}곳.`;

  const yTicks = [0, 2, 4, 6, 8, 10];
  const xTicks = [0, 10, 20, 30, 40];

  return (
    <svg
      className="ed-scatter-svg"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={label}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* horizontal grid + y labels */}
      {yTicks.map((t) => (
        <g key={t}>
          <line
            x1={PAD.l}
            y1={py(t)}
            x2={W - PAD.r}
            y2={py(t)}
            stroke="#e3ded1"
            strokeWidth={1}
            strokeDasharray={t === 0 ? undefined : '2 4'}
          />
          <text x={PAD.l - 10} y={py(t) + 3.5} textAnchor="end" fontSize={10} fill="#8a877d">
            {t}곳
          </text>
        </g>
      ))}

      {/* vertical grid + x labels */}
      {xTicks.map((t) => (
        <g key={t}>
          <line
            x1={px(t)}
            y1={PAD.t}
            x2={px(t)}
            y2={H - PAD.b}
            stroke="#e3ded1"
            strokeWidth={1}
            strokeDasharray={t === 0 ? undefined : '2 4'}
          />
          <text x={px(t)} y={H - PAD.b + 18} textAnchor="middle" fontSize={10} fill="#8a877d">
            {t}%
          </text>
        </g>
      ))}

      {/* axis titles */}
      <text x={W - PAD.r} y={H - PAD.b + 40} textAnchor="end" fontSize={10.5} fill="#5d5b54">
        1·2위 점수 격차 (%) →
      </text>
      <text x={14} y={18} fontSize={10.5} fill="#5d5b54">
        ↑ 상위 10곳 중 순위가 바뀐 곳
      </text>
      <text x={W - PAD.r} y={18} textAnchor="end" fontSize={10} fontWeight={700} fill="#8b2e25">
        {`● 1위 교체 ${swaps.length}곳`}
      </text>
      <text x={PAD.l + 4} y={62} fontSize={9.5} fill="#8a877d">
        좌상단 = 격차가 좁고 많이 흔들리는 구역
      </text>

      {/* points */}
      {plotted.map((r) => {
        const x = px(r.gapPct ?? 0);
        const y = py(r.changedTop10);
        const off = LABEL_OFFSET[r.key] ?? { dx: 11, dy: 4, anchor: 'start' as const };
        const swapped = r.leaderSwapped;
        return (
          <g key={r.key}>
            {swapped ? (
              <circle cx={x} cy={y} r={10.5} fill="none" stroke="#8b2e25" strokeWidth={1} opacity={0.4} />
            ) : null}
            <circle cx={x} cy={y} r={swapped ? 6.2 : 5.2} fill={swapped ? '#8b2e25' : '#1c4532'} />
            <text
              x={x + off.dx}
              y={y + off.dy}
              textAnchor={off.anchor}
              fontSize={11.6}
              fontWeight={swapped ? 700 : 600}
              fill={swapped ? '#8b2e25' : '#1b1b18'}
            >
              {r.tab}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
