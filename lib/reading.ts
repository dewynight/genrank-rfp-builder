/**
 * v3 home "이번 주 읽기" — SVG chart data computed from real GenRank.com API v2
 * weekly ranking responses (score / rank / previous_rank). Nothing here is estimated.
 *
 * Pure module — safe for server components.
 */
import type { CategoryRankingsResponse, RankingRow } from './types';

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/* ------------------------------------------------------------------ */
/* Chart 1 — score shape: top 11 bars, top-6 share, 10→11 cliff       */
/* ------------------------------------------------------------------ */

export interface CliffBar {
  rank: number;
  name: string;
  score: number;
  /** 1위 점수 = 100으로 둔 상대 점수 (%) */
  norm: number;
}

export interface CliffCategory {
  key: string;
  name: string;
  tab: string;
  weekStart: string;
  previousWeek: string;
  methodologyVersion: string;
  totalBrands: number;
  leader: { id: string; slug: string; name: string; score: number };
  /** top 11 rows, rank ascending */
  bars: CliffBar[];
  top5SharePct: number;
  top6SharePct: number;
  top10SharePct: number;
  /** (10위 score − 11위 score) ÷ 10위 score × 100 */
  cliffDropPct: number | null;
  cliffUpper: { name: string; score: number } | null;
  cliffLower: { name: string; score: number } | null;
}

export function buildCliffCategory(
  data: CategoryRankingsResponse,
  tab: string,
): CliffCategory | null {
  const rows = data.rankings.slice().sort((a, b) => a.rank - b.rank);
  const leader = rows[0];
  if (!leader || leader.score <= 0) return null;

  const sum = rows.reduce((s, r) => s + r.score, 0);
  const top5 = rows.slice(0, 5).reduce((s, r) => s + r.score, 0);
  const top6 = rows.slice(0, 6).reduce((s, r) => s + r.score, 0);
  const top10 = rows.slice(0, 10).reduce((s, r) => s + r.score, 0);

  const upper = rows[9] ?? null;
  const lower = rows[10] ?? null;
  const cliffDropPct =
    upper && lower && upper.score > 0
      ? round1(((upper.score - lower.score) / upper.score) * 100)
      : null;

  return {
    key: data.category.key,
    name: data.category.name_ko ?? data.category.name_en,
    tab,
    weekStart: data.week_start,
    previousWeek: data.previous_week,
    methodologyVersion: data.methodology_version,
    totalBrands: data.total,
    leader: { id: leader.id, slug: leader.slug, name: leader.name, score: leader.score },
    bars: rows.slice(0, 11).map((r) => ({
      rank: r.rank,
      name: r.name,
      score: r.score,
      norm: round1((r.score / leader.score) * 100),
    })),
    top5SharePct: sum > 0 ? round1((top5 / sum) * 100) : 0,
    top6SharePct: sum > 0 ? round1((top6 / sum) * 100) : 0,
    top10SharePct: sum > 0 ? round1((top10 / sum) * 100) : 0,
    cliffDropPct,
    cliffUpper: upper ? { name: upper.name, score: upper.score } : null,
    cliffLower: lower ? { name: lower.name, score: lower.score } : null,
  };
}

/* ------------------------------------------------------------------ */
/* Chart 2 — weekly rank diff timeline & boundary crossings           */
/* ------------------------------------------------------------------ */

export type Boundary = 'in5' | 'out5' | 'in10' | 'out10' | null;

export interface WeeklyMover {
  categoryKey: string;
  categoryName: string;
  categoryTab: string;
  id: string;
  slug: string;
  name: string;
  from: number;
  to: number;
  /** positive = moved up (previous_rank − rank) */
  delta: number;
  direction: 'up' | 'down';
  boundary: Boundary;
  implication: string;
}

function boundaryOf(from: number, to: number): Boundary {
  if (from > 5 && to <= 5) return 'in5';
  if (from <= 5 && to > 5) return 'out5';
  if (from > 10 && to <= 10) return 'in10';
  if (from <= 10 && to > 10) return 'out10';
  return null;
}

function implicationOf(from: number, to: number, boundary: Boundary): string {
  if (boundary === 'in5') return '상위 5위 진입 — 기본 숏리스트에 편입';
  if (boundary === 'out5') return '상위 5위 이탈 — 기본 숏리스트에서 제외';
  if (boundary === 'in10') return '상위 10위 진입 — 추가 후보로 검토';
  if (boundary === 'out10') return '상위 10위 이탈 — 후보군에서 제외';
  if (to === 1) return '1위 등극 — 견적 요청 1순위';
  if (from === 1) return '1위 자리 내줌 — 2순위 이하로';
  if (to <= 5) return '상위 5위 유지';
  return '상위 10위 유지';
}

/**
 * Rank changes inside the top 15 of the compared categories. We keep every brand
 * that crosses the top-5 / top-10 boundary, every move of 3+ places, and any
 * change at the #1 seat — these are the changes that alter a default shortlist.
 */
export function collectMovers(
  dataList: { data: CategoryRankingsResponse; tab: string }[],
  limit = 12,
): WeeklyMover[] {
  const movers: WeeklyMover[] = [];
  for (const { data, tab } of dataList) {
    const categoryName = data.category.name_ko ?? data.category.name_en;
    for (const row of data.rankings.slice(0, 15)) {
      const from = row.previous_rank;
      if (from === null || from === undefined) continue;
      const to = row.rank;
      const delta = from - to;
      if (delta === 0) continue;
      const boundary = boundaryOf(from, to);
      const top1 = to === 1 || from === 1;
      if (boundary || Math.abs(delta) >= 3 || top1) {
        movers.push({
          categoryKey: data.category.key,
          categoryName,
          categoryTab: tab,
          id: row.id,
          slug: row.slug,
          name: row.name,
          from,
          to,
          delta,
          direction: delta > 0 ? 'up' : 'down',
          boundary,
          implication: implicationOf(from, to, boundary),
        });
      }
    }
  }
  movers.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.to - b.to);
  return movers.slice(0, limit);
}

export interface BoundaryGroup {
  key: 'in5' | 'out5' | 'in10' | 'out10';
  label: string;
  hint: string;
  items: WeeklyMover[];
}

export function groupBoundaryMovers(movers: WeeklyMover[]): BoundaryGroup[] {
  const defs: { key: BoundaryGroup['key']; label: string; hint: string }[] = [
    { key: 'in5', label: '5위권 진입', hint: '기본 숏리스트(상위 5곳)에 새로 편입' },
    { key: 'out5', label: '5위권 이탈', hint: '기본 숏리스트에서 제외' },
    { key: 'in10', label: '10위권 진입', hint: '추가 후보로 검토할 만한 진입' },
    { key: 'out10', label: '10위권 이탈', hint: '10위 밖으로 밀림' },
  ];
  return defs
    .map((d) => ({ ...d, items: movers.filter((m) => m.boundary === d.key) }))
    .filter((g) => g.items.length > 0);
}

/* ------------------------------------------------------------------ */
/* Small helpers for the editorial sentences                          */
/* ------------------------------------------------------------------ */

export function rankRowSummary(row: RankingRow | null | undefined): string {
  if (!row) return '—';
  return `${row.rank}위 ${row.name}(${round1(row.score)}점)`;
}
