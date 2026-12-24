import { genrankEntityUrl } from '@/lib/urls';
import type { WeeklyMover } from '@/lib/reading';

interface Props {
  movers: WeeklyMover[];
  weekStart: string;
  previousWeek: string;
}

const WIDTH = 400;
const X_LEFT = 164;
const X_RIGHT = 390;
const RANK_MAX = 15;
const TOP = 46;
const ROW_H = 33;

function xOf(rank: number): number {
  const clamped = Math.min(RANK_MAX, Math.max(1, rank));
  return X_LEFT + ((clamped - 1) / (RANK_MAX - 1)) * (X_RIGHT - X_LEFT);
}

/**
 * Inline SVG "dumbbell" chart: for each weekly mover, a hollow dot at last week's rank
 * (previous_rank) connects to a filled dot at this week's rank. Dashed vertical rules mark
 * the top-5 (default shortlist) and top-10 boundaries so boundary crossings read at a glance.
 */
export function WeeklyDiffSvg({ movers, weekStart, previousWeek }: Props) {
  if (movers.length === 0) return null;
  const height = TOP + movers.length * ROW_H + 4;
  const x5 = xOf(5);
  const x10 = xOf(10);
  const label = `주간 순위 변동 타임라인: ${previousWeek} 대비 ${weekStart} 주차, 상위 15위 안에서 순위가 바뀐 ${movers.length}곳. ${movers
    .map((m) => `${m.name} ${m.from}위에서 ${m.to}위`)
    .join(', ')}.`;

  return (
    <svg
      className="ed-diff-svg"
      viewBox={`0 0 ${WIDTH} ${height}`}
      role="img"
      aria-label={label}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* axis: rank ticks */}
      {[1, 5, 10, 15].map((r) => (
        <g key={r}>
          <text
            x={xOf(r)}
            y={22}
            textAnchor="middle"
            fontSize={9.5}
            fill={r === 5 || r === 10 ? '#1c4532' : '#8a877d'}
            fontWeight={r === 5 || r === 10 ? 700 : 400}
          >
            {r}위
          </text>
        </g>
      ))}
      <line x1={X_LEFT} y1={30} x2={X_RIGHT} y2={30} stroke="#c5bfae" strokeWidth={1} />

      {/* boundary rules */}
      <line
        x1={x5}
        y1={34}
        x2={x5}
        y2={height - 4}
        stroke="#1c4532"
        strokeWidth={1}
        strokeDasharray="3 3"
        opacity={0.45}
      />
      <line
        x1={x10}
        y1={34}
        x2={x10}
        y2={height - 4}
        stroke="#b3aa94"
        strokeWidth={1}
        strokeDasharray="3 3"
        opacity={0.7}
      />
      <text x={x5 + 4} y={43} fontSize={8.4} fill="#1c4532" opacity={0.9}>
        5위 경계
      </text>
      <text x={x10 + 4} y={43} fontSize={8.4} fill="#8a877d">
        10위 경계
      </text>

      {movers.map((m, i) => {
        const cy = TOP + 12 + i * ROW_H;
        const fromX = xOf(m.from);
        const toX = xOf(m.to);
        const color = m.direction === 'up' ? '#1c4532' : '#8b2e25';
        const arrow = m.direction === 'up' ? `▲${Math.abs(m.delta)}` : `▼${Math.abs(m.delta)}`;
        return (
          <g key={`${m.categoryKey}-${m.id}`}>
            {m.boundary ? (
              <rect
                x={0}
                y={cy - 14}
                width={WIDTH}
                height={29}
                fill="#1c4532"
                opacity={0.045}
              />
            ) : null}
            <text x={4} y={cy - 5} fontSize={8.2} fill="#8a877d" letterSpacing={0.3}>
              {m.categoryTab}
            </text>
            <a
              href={genrankEntityUrl(m.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="ed-diff-name"
            >
              <text x={4} y={cy + 9.5} fontSize={12.6} fontWeight={600} fill="#1b1b18">
                {m.name}
              </text>
            </a>

            <line
              x1={fromX}
              y1={cy}
              x2={toX}
              y2={cy}
              stroke={color}
              strokeWidth={1.5}
              opacity={0.75}
            />
            <circle cx={fromX} cy={cy} r={3.4} fill="#fffdf8" stroke="#9a9588" strokeWidth={1.3} />
            <circle cx={toX} cy={cy} r={4.2} fill={color} />

            <text
              x={WIDTH - 4}
              y={cy + 3.5}
              textAnchor="end"
              fontSize={11.5}
              fontWeight={700}
              fill={color}
            >
              {arrow}
            </text>

            {/* from-rank and to-rank micro labels near the dots */}
            <text
              x={fromX}
              y={cy + 14.5}
              textAnchor="middle"
              fontSize={8.4}
              fill="#9a9588"
            >
              {m.from}
            </text>
            <text
              x={toX}
              y={cy - 7}
              textAnchor="middle"
              fontSize={8.8}
              fontWeight={700}
              fill={color}
            >
              {m.to}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
