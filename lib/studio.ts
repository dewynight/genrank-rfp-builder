/**
 * v3 home "RFP Studio" — live split-pane preview calculations.
 *
 * Pure module (safe for both server and client components, no server-only imports).
 * Every vendor figure comes from GenRank.com API v2 (score, rank, previous_rank).
 * The weighted score is a clearly labelled *sample* weighting computed from those
 * figures — it is never presented as GenRank's own ranking.
 */
import { formatNumber } from './format';
import type { RankingRow } from './types';

export interface StudioCategoryMeta {
  key: string;
  /** Short tab label */
  tab: string;
}

/** The four verified categories compared in the studio and the reading charts. */
export const STUDIO_CATEGORY_META: StudioCategoryMeta[] = [
  { key: 'software-productivity-groupware', tab: '그룹웨어' },
  { key: 'software-marketing-crm', tab: 'CRM' },
  { key: 'software-ai', tab: 'AI·자동화' },
  { key: 'software-data', tab: '데이터·분석' },
];

export const STUDIO_TAB_CODE: Record<string, string> = {
  'software-productivity-groupware': 'GW',
  'software-marketing-crm': 'CRM',
  'software-ai': 'AI',
  'software-data': 'DATA',
};

export interface StudioQuestionRef {
  text: string;
  slug: string;
}

export interface StudioCategoryData {
  key: string;
  tab: string;
  name: string;
  weekStart: string;
  previousWeek: string;
  methodologyVersion: string;
  totalBrands: number;
  /** Top 8 rows (rank ascending) — each candidate can be toggled in the studio. */
  rows: RankingRow[];
  /** First active GenRank.com registered question for this category. */
  question: StudioQuestionRef | null;
  questionTotal: number;
  /** Buyer-side requirement template for this category (no ranking numbers). */
  seeds: { id: string; label: string }[];
}

export const STUDIO_DEFAULTS = { budget: 300, seats: 100, focus: 70 } as const;

export const STUDIO_LIMITS = {
  budget: { min: 50, max: 1000, step: 10 },
  seats: { min: 10, max: 500, step: 5 },
  focus: { min: 0, max: 100, step: 5 },
} as const;

export const STUDIO_TOP_N = 8;
export const STUDIO_SHORTLIST_MIN = 3;
export const STUDIO_SHORTLIST_MAX = 5;

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export interface StudioScore {
  row: RankingRow;
  /** AI 노출 신뢰도: 이번 주 GenRank 점수 ÷ 카테고리 1위 점수 × 100 (0~100) */
  exposure: number;
  /** 주간 순위 모멘텀: 50 + (전주 순위 − 이번 주 순위) × 10, 0~100 클램프 */
  momentum: number;
  /** 평가 중점(노출 비중)을 적용한 예시 가중 점수 (100점 만점) */
  weighted: number;
  /** 선택한 후보들 사이에서의 예시 가중 순위 (동점은 GenRank 순위 우선) */
  weightedRank: number;
}

/**
 * Score the selected candidates. `leaderScore` is the category's #1 GenRank score
 * (even when #1 is not selected) so exposure stays comparable while toggling candidates.
 */
export function scoreStudioCandidates(
  rows: RankingRow[],
  focusExposure: number,
  leaderScore?: number,
): StudioScore[] {
  if (rows.length === 0) return [];
  const base =
    leaderScore && leaderScore > 0 ? leaderScore : rows.reduce((m, r) => Math.max(m, r.score), 0);
  const focus = clamp(focusExposure, 0, 100);

  const scored: StudioScore[] = rows.map((row) => {
    const exposure = base > 0 ? round1(clamp((row.score / base) * 100, 0, 100)) : 0;
    const from = row.previous_rank;
    const momentum =
      from === null || from === undefined ? 50 : round1(clamp(50 + (from - row.rank) * 10, 0, 100));
    const weighted = round1((exposure * focus + momentum * (100 - focus)) / 100);
    return { row, exposure, momentum, weighted, weightedRank: 0 };
  });

  const ordered = scored
    .slice()
    .sort((a, b) => b.weighted - a.weighted || a.row.rank - b.row.rank);
  let previous: number | null = null;
  let currentRank = 0;
  ordered.forEach((c, index) => {
    if (previous === null || c.weighted !== previous) {
      currentRank = index + 1;
      previous = c.weighted;
    }
    c.weightedRank = currentRank;
  });

  return scored;
}

export function sortStudioScores(scores: StudioScore[]): StudioScore[] {
  return scores
    .slice()
    .sort((a, b) => a.weightedRank - b.weightedRank || a.row.rank - b.row.rank);
}

/** 좌석당 월 예산 한도 (만원) = 월 예산 ÷ 도입 좌석. 순수 산술입니다. */
export function perSeatBudgetManwon(budget: number, seats: number): number {
  if (!Number.isFinite(budget) || !Number.isFinite(seats) || seats <= 0) return 0;
  return round1(budget / seats);
}

export interface StudioQuestionSet {
  /** 필수 기능 템플릿에서 나온 확인 질문 (3개) */
  feature: string[];
  /** 도입 규모(좌석)에 따라 바뀌는 질문 */
  scale: { label: string; text: string };
  /** 좌석당 예산 한도에 따라 바뀌는 질문 */
  budget: { label: string; text: string };
}

const GOVERNANCE_RE = /(SSO|계정|권한|감사|보안|개인정보|온프레미스|프라이빗|RLS|다중인증|로그)/;

/**
 * Confirmation questions for the RFP paper. These are RFP template rules derived
 * from the category's requirement template and the buyer's own inputs (seats, budget) —
 * they are not vendor facts.
 */
export function buildStudioQuestions(
  seeds: { id: string; label: string }[],
  seats: number,
  perSeat: number,
): StudioQuestionSet {
  const feature = seeds.slice(0, 3).map((s) => `“${s.label}” 제공 여부와 추가 요금을 알려 주십시오.`);

  let scale: StudioQuestionSet['scale'];
  if (seats >= 100) {
    const governance = seeds.find((s) => GOVERNANCE_RE.test(s.label));
    scale = governance
      ? {
          label: '규모',
          text: `“${governance.label}” 제공 여부와 ${formatNumber(seats, 0)}석 일괄 배포 일정·관리자 교육을 알려 주십시오.`,
        }
      : {
          label: '규모',
          text: `${formatNumber(seats, 0)}석 일괄 배포: 계정·권한(SSO·AD) 연동과 배포 일정·관리자 교육을 알려 주십시오.`,
        };
  } else {
    scale = {
      label: '규모',
      text: `${formatNumber(seats, 0)}석 도입: 초기 설정·데이터 이관 지원 범위와 온보딩 일정을 알려 주십시오.`,
    };
  }

  let budget: StudioQuestionSet['budget'];
  if (perSeat < 2) {
    budget = {
      label: '예산',
      text: `좌석당 월 ${formatNumber(perSeat, 1)}만원 예산 한도 내 최소 구성(필수 기능 한정) 견적과 유료 옵션을 분리해 제시해 주십시오.`,
    };
  } else if (perSeat < 5) {
    budget = {
      label: '예산',
      text: `좌석당 월 ${formatNumber(perSeat, 1)}만원 기준 — 좌석 수 구간별 단가와 연간 약정 할인 조건을 제시해 주십시오.`,
    };
  } else {
    budget = {
      label: '예산',
      text: `좌석당 월 ${formatNumber(perSeat, 1)}만원 예산: 온프레미스·프라이빗 배포와 전담 지원(SLA) 포함 범위를 견적에 포함해 주십시오.`,
    };
  }

  return { feature, scale, budget };
}

export interface FocusExample {
  categoryTab: string;
  categoryName: string;
  /** 후보 이름 */
  candidateName: string;
  atDefaultRank: number;
  atDefaultWeighted: number;
  atFullExposureRank: number;
  atFullExposureWeighted: number;
  genrankRank: number;
  /** 전주 1위 → 이번 주 1위가 바뀐 경우 */
  leaderSwap: { previousLeaderName: string; leaderName: string } | null;
}

/**
 * A concrete, computed example of how the weighting focus changes the shortlist order
 * using this week's real GenRank rows. Returns null when no order changes at all.
 */
export function buildFocusExample(category: StudioCategoryData): FocusExample | null {
  const top = category.rows.slice(0, STUDIO_SHORTLIST_MAX);
  if (top.length < 2) return null;
  const leaderScore = category.rows[0]?.score ?? 0;
  const atDefault = sortStudioScores(scoreStudioCandidates(top, STUDIO_DEFAULTS.focus, leaderScore));
  const atFull = sortStudioScores(scoreStudioCandidates(top, 100, leaderScore));

  let pick: StudioScore | null = null;
  let biggest = 0;
  for (const cand of atDefault) {
    const other = atFull.find((x) => x.row.id === cand.row.id);
    if (!other || other.weightedRank === cand.weightedRank) continue;
    const shift = Math.abs(other.weightedRank - cand.weightedRank);
    if (
      shift > biggest ||
      (shift === biggest && pick !== null && cand.row.rank < pick.row.rank)
    ) {
      biggest = shift;
      pick = cand;
    }
  }
  if (!pick) {
    pick = atDefault.find((c) => c.row.rank !== c.weightedRank) ?? null;
  }
  if (!pick) return null;
  const full = atFull.find((x) => x.row.id === pick.row.id);
  if (!full) return null;

  const leader = category.rows.find((r) => r.rank === 1);
  const prevLeader = category.rows.find((r) => r.previous_rank === 1 && r.rank !== 1);
  const leaderSwap =
    leader && prevLeader ? { previousLeaderName: prevLeader.name, leaderName: leader.name } : null;

  return {
    categoryTab: category.tab,
    categoryName: category.name,
    candidateName: pick.row.name,
    atDefaultRank: pick.weightedRank,
    atDefaultWeighted: pick.weighted,
    atFullExposureRank: full.weightedRank,
    atFullExposureWeighted: full.weighted,
    genrankRank: pick.row.rank,
    leaderSwap,
  };
}
