import { genrankEntityUrl } from '@/lib/urls';
import type { WeeklyMover } from '@/lib/reading';

interface Props {
  movers: WeeklyMover[];
  weekStart: string;
  previousWeek: string;
}

/**
 * v4 dumbbell chart — v3 review fixes:
 *  - the brand-label column is now its own 196px gutter with a hairline separator, so
 *    long names never touch the "1위" tick;
 *  - names are shortened by estimated pixel width (…), rows are 40px tall;
 *  - the rank-change arrow has its own right-hand column (no collision with rank 15);
 *  - no text underline at rest (hover only).
 */
const WIDTH = 480;
const DIVIDER_X = 200;
const X_LEFT = 216;
const X_RIGHT = 392;
const ARROW_X = 474;
const RANK_MAX = 15;
const TOP = 60;
const ROW_H = 40;
const NAME_FONT = 12.4;
const NAME_MAX_PX = 182;

function xOf(rank: number): number {
  const clamped = Math.min(RANK_MAX, Math.max(1, rank));
  return X_LEFT + ((clamped - 1) / (RANK_MAX - 1)) * (X_RIGHT - X_LEFT);
}

/** Rough pixel width of a mixed Korean/Latin name at NAME_FONT. */
function estimateWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    // CJK / Hangul syllables are full-width; Latin, digits and punctuation ~0.58em.
    width += code >= 0x2e80 ? NAME_FONT : NAME_FONT * 0.58;
  }
  return width;
}

function fitName(name: string): string {
  if (estimateWidth(name) <= NAME_MAX_PX) return name;
  let out = '';
  let width = 0;
  for (const ch of name) {
    const code = ch.codePointAt(0) ?? 0;
    const w = code >= 0x2e80 ? NAME_FONT : NAME_FONT * 0.58;
    if (width + w > NAME_MAX_PX - NAME_FONT) break;
    out += ch;
    width += w;
  }
  return `${out.trimEnd()}…`;
}

export function WeeklyDiffSvg({ movers, weekStart, previousWeek }: Props) {
  if (movers.length === 0) return null;
  const height = TOP + movers.length * ROW_H + 6;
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
        <text
          key={r}
          x={xOf(r)}
          y={24}
          textAnchor="middle"
          fontSize={9.5}
          fill={r === 5 || r === 10 ? '#1c4532' : '#8a877d'}
          fontWeight={r === 5 || r === 10 ? 700 : 400}
        >
          {r}위
        </text>
      ))}
      <line x1={X_LEFT} y1={32} x2={X_RIGHT} y2={32} stroke="#c5bfae" strokeWidth={1} />

      {/* boundary rules */}
      <line
        x1={x5}
        y1={36}
        x2={x5}
        y2={height - 4}
        stroke="#1c4532"
        strokeWidth={1}
        strokeDasharray="3 3"
        opacity={0.45}
      />
      <line
        x1={x10}
        y1={36}
        x2={x10}
        y2={height - 4}
        stroke="#b3aa94"
        strokeWidth={1}
        strokeDasharray="3 3"
        opacity={0.7}
      />
      <text x={x5 + 4} y={46} fontSize={8.6} fill="#1c4532" opacity={0.9}>
        5위 경계
      </text>
      <text x={x10 + 4} y={46} fontSize={8.6} fill="#8a877d">
        10위 경계
      </text>

      {/* label gutter separator */}
      <line x1={DIVIDER_X} y1={36} x2={DIVIDER_X} y2={height - 4} stroke="#ddd8cb" strokeWidth={1} />

      {movers.map((m, i) => {
        const cy = TOP + i * ROW_H + 14;
        const fromX = xOf(m.from);
        const toX = xOf(m.to);
        const color = m.direction === 'up' ? '#1c4532' : '#8b2e25';
        const arrow = m.direction === 'up' ? `▲${Math.abs(m.delta)}` : `▼${Math.abs(m.delta)}`;
        return (
          <g key={`${m.categoryKey}-${m.id}`}>
            {m.boundary ? (
              <rect x={0} y={cy - 17} width={WIDTH} height={34} fill="#1c4532" opacity={0.045} />
            ) : null}
            <text x={4} y={cy - 9} fontSize={8.8} fill="#8a877d" letterSpacing={0.4}>
              {m.categoryTab}
            </text>
            <a
              href={genrankEntityUrl(m.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="ed-diff-name"
            >
              <title>{m.name}</title>
              <text x={4} y={cy + 9.5} fontSize={NAME_FONT} fontWeight={600} fill="#1b1b18">
                {fitName(m.name)}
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
            <circle cx={fromX} cy={cy} r={3.5} fill="#fffdf8" stroke="#9a9588" strokeWidth={1.3} />
            <circle cx={toX} cy={cy} r={4.4} fill={color} />

            <text
              x={ARROW_X}
              y={cy + 4}
              textAnchor="end"
              fontSize={11.5}
              fontWeight={700}
              fill={color}
            >
              {arrow}
            </text>

            {/* from-rank and to-rank micro labels near the dots */}
            <text x={fromX} y={cy + 16.5} textAnchor="middle" fontSize={8.8} fill="#9a9588">
              {m.from}
            </text>
            <text
              x={toX}
              y={cy - 8}
              textAnchor="middle"
              fontSize={9.2}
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
