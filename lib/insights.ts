/**
 * Real-data insights computed from GenRank.com API v2 responses.
 *
 * Every number produced here is derived from the `score`, `rank` and `previous_rank`
 * fields returned by `GET /categories/{key}/rankings` (language=ko). Nothing in this
 * module invents or estimates a value: the same response that renders the tables on
 * /c/[key] is what the insight cards summarise, and each card prints its basis
 * (week, methodology version, row count) alongside the GenRank.com source link.
 *
 * Safe for both server and client components (no server-only imports).
 */
import type { CategoryQuestionsResponse, CategoryRankingsResponse, RankingRow } from './types';

/** Category shown in the home live sample preview (실제 API에서 확인한 키). */
export const SAMPLE_CATEGORY_KEY = 'software-productivity-groupware';

/** Four verified curated categories compared side by side on the home page. */
export const COMPARE_CATEGORY_KEYS = [
  'software-productivity-groupware',
  'software-marketing-crm',
  'software-ai',
  'software-data',
] as const;

export type ChangeDirection = 'up' | 'down' | 'flat' | 'new';

export interface RankChange {
  row: RankingRow;
  from: number | null;
  to: number;
  delta: number; // positive = moved up (previous_rank - rank)
  direction: ChangeDirection;
}

export interface CategoryInsight {
  key: string;
  name: string;
  weekStart: string;
  previousWeek: string;
  methodologyVersion: string;
  totalBrands: number;
  shownRows: number;
  leader: RankingRow | null;
  runnerUp: RankingRow | null;
  fifth: RankingRow | null;
  /** 1위 점수 대비 2위 점수가 낮은 비율(%). (1위 − 2위) ÷ 1위 × 100 */
  gapToSecondPct: number | null;
  /** 1위 점수 대비 5위 점수가 낮은 비율(%). */
  gapToFifthPct: number | null;
  top5Sum: number;
  top10Sum: number;
  shownSum: number;
  /** 상위 50곳(표시 행) 점수 합 중 상위 5곳의 비중(%). */
  top5SharePct: number | null;
  top10SharePct: number | null;
  /** 10위 → 11위에서 점수가 꺾이는 폭(%). */
  cliff: { upper: RankingRow; lower: RankingRow; dropPct: number } | null;
  upCount: number;
  downCount: number;
  flatCount: number;
  newCount: number;
  movedTop10: RankChange[];
  topGainers: RankChange[];
  topLosers: RankChange[];
  newEntries: RankingRow[];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function classifyChange(row: RankingRow): RankChange {
  const from = row.previous_rank;
  if (from === null || from === undefined) {
    return { row, from: null, to: row.rank, delta: 0, direction: 'new' };
  }
  const delta = from - row.rank;
  return {
    row,
    from,
    to: row.rank,
    delta,
    direction: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat',
  };
}

export function buildCategoryInsight(data: CategoryRankingsResponse): CategoryInsight {
  const rows = data.rankings.slice().sort((a, b) => a.rank - b.rank);
  const shownRows = rows.length;
  const leader = rows[0] ?? null;
  const runnerUp = rows[1] ?? null;
  const fifth = rows[4] ?? null;

  const scores = rows.map((r) => r.score);
  const shownSum = scores.reduce((sum, s) => sum + s, 0);
  const top5Sum = scores.slice(0, 5).reduce((sum, s) => sum + s, 0);
  const top10Sum = scores.slice(0, 10).reduce((sum, s) => sum + s, 0);

  const gapToSecondPct =
    leader && runnerUp && leader.score > 0
      ? round1(((leader.score - runnerUp.score) / leader.score) * 100)
      : null;
  const gapToFifthPct =
    leader && fifth && leader.score > 0
      ? round1(((leader.score - fifth.score) / leader.score) * 100)
      : null;

  const top5SharePct = shownSum > 0 ? round1((top5Sum / shownSum) * 100) : null;
  const top10SharePct = shownSum > 0 ? round1((top10Sum / shownSum) * 100) : null;

  const upper = rows[9] ?? null;
  const lower = rows[10] ?? null;
  const cliff =
    upper && lower && upper.score > 0
      ? { upper, lower, dropPct: round1(((upper.score - lower.score) / upper.score) * 100) }
      : null;

  const changes = rows.map(classifyChange);
  const upCount = changes.filter((c) => c.direction === 'up').length;
  const downCount = changes.filter((c) => c.direction === 'down').length;
  const flatCount = changes.filter((c) => c.direction === 'flat').length;
  const newCount = changes.filter((c) => c.direction === 'new').length;

  const movedTop10 = changes
    .filter((c) => c.to <= 10 && (c.direction === 'up' || c.direction === 'down' || c.direction === 'new'))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.to - b.to);

  const topGainers = changes
    .filter((c) => c.direction === 'up')
    .sort((a, b) => b.delta - a.delta || a.to - b.to)
    .slice(0, 3);
  const topLosers = changes
    .filter((c) => c.direction === 'down')
    .sort((a, b) => a.delta - b.delta || a.to - b.to)
    .slice(0, 3);

  return {
    key: data.category.key,
    name: data.category.name_ko ?? data.category.name_en,
    weekStart: data.week_start,
    previousWeek: data.previous_week,
    methodologyVersion: data.methodology_version,
    totalBrands: data.total,
    shownRows,
    leader,
    runnerUp,
    fifth,
    gapToSecondPct,
    gapToFifthPct,
    top5Sum,
    top10Sum,
    shownSum,
    top5SharePct,
    top10SharePct,
    cliff,
    upCount,
    downCount,
    flatCount,
    newCount,
    movedTop10,
    topGainers,
    topLosers,
    newEntries: rows.filter((r) => r.previous_rank === null || r.previous_rank === undefined).slice(0, 5),
  };
}

export interface CrossCategoryRank {
  categoryKey: string;
  categoryName: string;
  leaderName: string;
  leaderScore: number;
  metric: number;
}

export interface CrossCategorySummary {
  weekStart: string | null;
  methodologyVersion: string | null;
  tightest: CrossCategoryRank | null;
  widest: CrossCategoryRank | null;
  mostConcentrated: CrossCategoryRank | null;
  leastConcentrated: CrossCategoryRank | null;
}

/** Which compared category has the tightest leader race, widest gap, highest concentration. */
export function summarizeCategories(insights: CategoryInsight[]): CrossCategorySummary {
  const valid = insights.filter((i) => i.leader);
  const pick = (
    metric: (i: CategoryInsight) => number | null,
    mode: 'min' | 'max',
  ): CrossCategoryRank | null => {
    let best: { insight: CategoryInsight; value: number } | null = null;
    for (const insight of valid) {
      const value = metric(insight);
      if (value === null) continue;
      if (
        best === null ||
        (mode === 'min' ? value < best.value : value > best.value)
      ) {
        best = { insight, value };
      }
    }
    if (!best) return null;
    const leader = best.insight.leader as RankingRow;
    return {
      categoryKey: best.insight.key,
      categoryName: best.insight.name,
      leaderName: leader.name,
      leaderScore: leader.score,
      metric: best.value,
    };
  };

  const first = valid[0] ?? null;
  return {
    weekStart: first?.weekStart ?? null,
    methodologyVersion: first?.methodologyVersion ?? null,
    tightest: pick((i) => i.gapToSecondPct, 'min'),
    widest: pick((i) => i.gapToSecondPct, 'max'),
    mostConcentrated: pick((i) => i.top5SharePct, 'max'),
    leastConcentrated: pick((i) => i.top5SharePct, 'min'),
  };
}

export interface HomeMover extends RankChange {
  categoryKey: string;
  categoryName: string;
}

/** Rank changes within the top 10 of each compared category, biggest move first. */
export function collectWeeklyMovers(insights: CategoryInsight[], limit = 8): HomeMover[] {
  const movers: HomeMover[] = [];
  for (const insight of insights) {
    for (const change of insight.movedTop10) {
      movers.push({ ...change, categoryKey: insight.key, categoryName: insight.name });
    }
  }
  return movers
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.to - b.to)
    .slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Home live sample preview — example weighting from real GenRank data */
/* ------------------------------------------------------------------ */

export const SAMPLE_WEIGHTS = { exposure: 70, momentum: 30 } as const;

export interface SampleCandidate {
  row: RankingRow;
  /** AI 노출 신뢰도: 이번 주 GenRank 점수 ÷ 후보 최고점 × 100 (0~100) */
  exposure: number;
  /** 주간 순위 모멘텀: 50 + (전주 순위 − 이번 주 순위) × 10, 0~100 클램프 */
  momentum: number;
  /** 예시 가중치(노출 70 : 모멘텀 30) 적용 결과 (100점 만점) */
  weighted: number;
  weightedRank: number;
  change: RankChange;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function buildSampleCandidates(
  data: CategoryRankingsResponse,
  count = 5,
): SampleCandidate[] {
  const rows = data.rankings.slice().sort((a, b) => a.rank - b.rank).slice(0, count);
  if (rows.length === 0) return [];
  const maxScore = rows.reduce((m, r) => Math.max(m, r.score), 0);

  const scored: SampleCandidate[] = rows.map((row) => {
    const exposure = maxScore > 0 ? round1(clamp((row.score / maxScore) * 100, 0, 100)) : 0;
    const from = row.previous_rank;
    const momentum =
      from === null || from === undefined
        ? 50
        : round1(clamp(50 + (from - row.rank) * 10, 0, 100));
    const weighted = round1(
      (exposure * SAMPLE_WEIGHTS.exposure + momentum * SAMPLE_WEIGHTS.momentum) / 100,
    );
    return {
      row,
      exposure,
      momentum,
      weighted,
      weightedRank: 0,
      change: classifyChange(row),
    };
  });

  const ranked = scored.slice().sort((a, b) => b.weighted - a.weighted || a.row.rank - b.row.rank);
  let previous: number | null = null;
  let currentRank = 0;
  ranked.forEach((c, index) => {
    if (previous === null || c.weighted !== previous) {
      currentRank = index + 1;
      previous = c.weighted;
    }
    c.weightedRank = currentRank;
  });

  return scored;
}

/** Sample checklist items turned into vendor confirmation questions (from the category template). */
export function buildVendorQuestions(
  seeds: { id: string; label: string }[],
  count = 3,
): string[] {
  return seeds.slice(0, count).map((s) => s.label);
}

/** First question registered on GenRank.com for the sample category (real API text). */
export function sampleQuestionLine(questions: CategoryQuestionsResponse | null): string | null {
  if (!questions || questions.questions.length === 0) return null;
  return questions.questions[0].text;
}
