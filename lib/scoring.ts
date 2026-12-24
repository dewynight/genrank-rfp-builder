import type { RankingRow } from './types';
import {
  DEFAULT_WEIGHTS,
  DIMENSIONS,
  SHORTLIST_DEFAULT,
  SHORTLIST_MAX,
  SHORTLIST_MIN,
  type DeploymentValue,
  type DimensionId,
  type RequirementSeed,
} from './presets';

export type FeatureState = 'confirmed' | 'unconfirmed' | 'missing';

export const FEATURE_STATE_LABEL: Record<FeatureState, string> = {
  confirmed: '확인됨',
  unconfirmed: '확인 필요',
  missing: '불가',
};

export interface Requirement {
  id: string;
  label: string;
  included: boolean;
}

export interface CandidateState {
  costAnnual: number | null; // 만원 / 년
  ease: number | null; // 1~5
  support: number | null; // 1~5
  features: Record<string, FeatureState>;
  note: string;
}

export interface BuyerInfo {
  org: string;
  contact: string;
  dueDate: string; // YYYY-MM-DD
}

export interface BuilderState {
  version: 1;
  weekStart: string;
  selectedIds: string[];
  budgetMonthly: number | null; // 만원 / 월
  seats: number | null;
  deployment: DeploymentValue;
  weights: Record<DimensionId, number>;
  requirements: Requirement[];
  candidates: Record<string, CandidateState>;
  buyer: BuyerInfo;
  updatedAt: string;
}

export function emptyCandidateState(): CandidateState {
  return { costAnnual: null, ease: null, support: null, features: {}, note: '' };
}

export function createDefaultState(
  rows: RankingRow[],
  seeds: RequirementSeed[],
  weekStart: string,
  picks?: { addId?: string; candidateIds?: string[] },
): BuilderState {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const selected: string[] = [];
  const push = (id: string) => {
    if (selected.length >= SHORTLIST_MAX) return;
    if (byId.has(id) && !selected.includes(id)) selected.push(id);
  };

  if (picks?.candidateIds?.length) {
    // A shared URL (?candidates=...) reproduces exactly that shortlist instead of
    // padding it back up to the default five.
    picks.candidateIds.forEach(push);
    if (picks.addId) push(picks.addId);
  } else {
    if (picks?.addId) push(picks.addId);
    for (const row of rows) {
      if (selected.length >= SHORTLIST_DEFAULT) break;
      push(row.id);
    }
  }
  // A shared link may name candidates outside the visible top 50; they are not shown
  // because we cannot attach GenRank data to them, so nothing is forced here.

  return {
    version: 1,
    weekStart,
    selectedIds: selected,
    budgetMonthly: null,
    seats: null,
    deployment: '',
    weights: { ...DEFAULT_WEIGHTS },
    requirements: seeds.map((s) => ({ id: s.id, label: s.label, included: true })),
    candidates: Object.fromEntries(selected.map((id) => [id, emptyCandidateState()])),
    buyer: { org: '', contact: '', dueDate: '' },
    updatedAt: new Date().toISOString(),
  };
}

/** Reconcile a state loaded from localStorage with the current week's rankings. */
export function reconcileState(
  saved: BuilderState,
  rows: RankingRow[],
  seeds: RequirementSeed[],
  weekStart: string,
  picks?: { addId?: string; candidateIds?: string[] },
): BuilderState {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const savedIds = Array.isArray(saved.selectedIds)
    ? saved.selectedIds.filter((id): id is string => typeof id === 'string')
    : [];
  // Preserve the buyer's saved shortlist exactly — 0, 1 or 2 picks included. Padding it
  // back to 3 silently changed the shortlist the buyer chose every time the page reloaded.
  const selected = savedIds.filter((id) => byId.has(id)).slice(0, SHORTLIST_MAX);

  // A shared /b/[id] link (?add=) only works when the brand is in this week's visible rows.
  // An unknown id or one outside the top rows must never occupy a shortlist slot.
  const addId = typeof picks?.addId === 'string' && byId.has(picks.addId) ? picks.addId : undefined;
  if (addId && !selected.includes(addId)) {
    if (selected.length >= SHORTLIST_MAX) {
      selected[selected.length - 1] = addId;
    } else {
      selected.push(addId);
    }
  }

  const push = (id: string) => {
    if (selected.length >= SHORTLIST_MAX) return;
    if (byId.has(id) && !selected.includes(id)) selected.push(id);
  };
  if (picks?.candidateIds?.length) picks.candidateIds.forEach(push);

  // If every saved pick dropped out of this week's top rows, start from the default shortlist.
  if (savedIds.length > 0 && selected.length === 0) {
    rows.slice(0, SHORTLIST_DEFAULT).forEach((r) => push(r.id));
  }

  // Keep the saved requirement list (validated) and append any template items not seen yet.
  const requirements: Requirement[] = [];
  const savedRequirements = Array.isArray(saved.requirements) ? saved.requirements : [];
  for (const item of savedRequirements) {
    if (!item || typeof item !== 'object') continue;
    const req = item as Partial<Requirement>;
    if (typeof req.id !== 'string' || typeof req.label !== 'string') continue;
    if (req.id.length < 1 || req.id.length > 100 || requirements.some((r) => r.id === req.id)) continue;
    requirements.push({ id: req.id, label: req.label.slice(0, 80), included: req.included !== false });
  }
  for (const seed of seeds) {
    if (!requirements.some((r) => r.id === seed.id || r.label === seed.label)) {
      requirements.push({ id: seed.id, label: seed.label, included: true });
    }
  }

  const weights = { ...DEFAULT_WEIGHTS };
  const savedWeights =
    saved.weights && typeof saved.weights === 'object' ? (saved.weights as Record<string, unknown>) : null;
  if (savedWeights) {
    for (const id of Object.keys(DEFAULT_WEIGHTS) as DimensionId[]) {
      const raw = savedWeights[id];
      if (typeof raw === 'number' && Number.isFinite(raw)) {
        weights[id] = Math.min(100, Math.max(0, Math.round(raw)));
      }
    }
  }

  const candidates: Record<string, CandidateState> = {};
  for (const id of selected) {
    candidates[id] = sanitizeCandidate(saved.candidates?.[id]);
  }

  const budget = toFiniteNumber(saved.budgetMonthly);
  const seats = toFiniteNumber(saved.seats);
  const savedBuyer = saved.buyer && typeof saved.buyer === 'object' ? saved.buyer : null;

  return {
    version: 1,
    weekStart,
    selectedIds: selected,
    budgetMonthly: budget !== null && budget >= 0 ? budget : null,
    seats: seats !== null && seats >= 0 ? Math.round(seats) : null,
    deployment: isDeploymentValue(saved.deployment) ? saved.deployment : '',
    weights,
    requirements,
    candidates,
    buyer: {
      org: typeof savedBuyer?.org === 'string' ? savedBuyer.org.slice(0, 80) : '',
      contact: typeof savedBuyer?.contact === 'string' ? savedBuyer.contact.slice(0, 100) : '',
      dueDate: typeof savedBuyer?.dueDate === 'string' ? savedBuyer.dueDate.slice(0, 10) : '',
    },
    updatedAt: typeof saved.updatedAt === 'string' ? saved.updatedAt : new Date().toISOString(),
  };
}

function isDeploymentValue(value: unknown): value is DeploymentValue {
  return value === '' || value === 'cloud' || value === 'onprem' || value === 'either';
}

function toFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function sanitizeCandidate(prev: unknown): CandidateState {
  if (!prev || typeof prev !== 'object') return emptyCandidateState();
  const p = prev as Partial<CandidateState>;
  const cost = toFiniteNumber(p.costAnnual);
  const ease = toFiniteNumber(p.ease);
  const support = toFiniteNumber(p.support);
  const features: Record<string, FeatureState> = {};
  if (p.features && typeof p.features === 'object') {
    for (const [key, value] of Object.entries(p.features)) {
      if (value === 'confirmed' || value === 'unconfirmed' || value === 'missing') features[key] = value;
    }
  }
  return {
    costAnnual: cost !== null && cost >= 0 ? cost : null,
    ease: ease !== null && ease >= 1 && ease <= 5 ? ease : null,
    support: support !== null && support >= 1 && support <= 5 ? support : null,
    features,
    note: typeof p.note === 'string' ? p.note.slice(0, 500) : '',
  };
}

export function normalizeWeights(weights: Record<DimensionId, number>): Record<DimensionId, number> {
  const total = DIMENSIONS.reduce((sum, d) => sum + Math.max(0, weights[d.id] ?? 0), 0);
  const out = {} as Record<DimensionId, number>;
  for (const d of DIMENSIONS) {
    out[d.id] = total > 0 ? (Math.max(0, weights[d.id] ?? 0) / total) * 100 : 0;
  }
  return out;
}

export interface FeatureCounts {
  confirmed: number;
  unconfirmed: number;
  missing: number;
  total: number;
}

export interface CandidateEvaluation {
  id: string;
  row: RankingRow;
  scores: Record<DimensionId, number | null>;
  featureCounts: FeatureCounts;
  /** Weighted score over every weighted dimension (100-point scale). */
  provisionalTotal: number | null;
  /** Weighted score once every weighted dimension has a value; null while incomplete. */
  total: number | null;
  rankByTotal: number | null;
  appliedWeightPercent: number;
  missing: DimensionId[];
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function evaluateShortlist(state: BuilderState, rows: RankingRow[]): CandidateEvaluation[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const selectedRows = state.selectedIds
    .map((id) => byId.get(id))
    .filter((r): r is RankingRow => Boolean(r));

  const maxScore = selectedRows.reduce((m, r) => Math.max(m, r.score), 0);
  const includedRequirements = state.requirements.filter((r) => r.included);
  const weightTotal = DIMENSIONS.reduce((sum, d) => sum + Math.max(0, state.weights[d.id] ?? 0), 0);

  const evaluations: CandidateEvaluation[] = selectedRows.map((row) => {
    const input = state.candidates[row.id] ?? emptyCandidateState();

    // 1) AI 노출 신뢰도 — relative GenRank score within this shortlist (best = 100)
    const exposure = maxScore > 0 ? round1(clamp((row.score / maxScore) * 100, 0, 100)) : null;

    // 2) 예산 적합도 — annual quote vs 12 × monthly budget. 0 is a real value on both
    //    sides: a 0-won quote fits any budget, and a 0 budget only fits a 0-won quote.
    let budget: number | null = null;
    if (
      state.budgetMonthly !== null &&
      state.budgetMonthly >= 0 &&
      input.costAnnual !== null &&
      input.costAnnual >= 0
    ) {
      const annualBudget = state.budgetMonthly * 12;
      budget =
        input.costAnnual <= annualBudget
          ? 100
          : round1(clamp((annualBudget / input.costAnnual) * 100, 0, 100));
    }

    // 3) 필수 기능 충족도 — only once at least one item has been marked for this candidate;
    //    untouched checklist items stay unknown instead of silently scoring zero.
    let fit: number | null = null;
    const counts: FeatureCounts = { confirmed: 0, unconfirmed: 0, missing: 0, total: includedRequirements.length };
    let anyAssessed = false;
    for (const req of includedRequirements) {
      const s = input.features[req.id] ?? 'unconfirmed';
      if (input.features[req.id] !== undefined) anyAssessed = true;
      if (s === 'confirmed') counts.confirmed += 1;
      else if (s === 'missing') counts.missing += 1;
      else counts.unconfirmed += 1;
    }
    if (counts.total > 0 && anyAssessed) {
      fit = round1((counts.confirmed / counts.total) * 100);
    }

    // 4) 도입·운영 편의 / 5) 지원·안정성 — buyer ratings 1~5
    const ease = input.ease !== null && input.ease >= 1 && input.ease <= 5 ? round1(input.ease * 20) : null;
    const support =
      input.support !== null && input.support >= 1 && input.support <= 5 ? round1(input.support * 20) : null;

    const scores: Record<DimensionId, number | null> = { exposure, budget, fit, ease, support };

    let weightedSum = 0;
    let appliedWeight = 0;
    const missing: DimensionId[] = [];
    for (const dim of DIMENSIONS) {
      const w = Math.max(0, state.weights[dim.id] ?? 0);
      const s = scores[dim.id];
      if (w <= 0) continue;
      if (s === null) {
        missing.push(dim.id);
        continue;
      }
      weightedSum += w * s;
      appliedWeight += w;
    }

    const total = appliedWeight > 0 ? round1(weightedSum / appliedWeight) : null;
    const appliedWeightPercent = weightTotal > 0 ? round1((appliedWeight / weightTotal) * 100) : 0;
    // A candidate is ranked only when every weighted dimension has a value, so a
    // half-filled column cannot outrank a fully evaluated one.
    const complete = total !== null && appliedWeightPercent >= 99.95;

    return {
      id: row.id,
      row,
      scores,
      featureCounts: counts,
      provisionalTotal: total,
      total: complete ? total : null,
      rankByTotal: null,
      appliedWeightPercent,
      missing,
    };
  });

  const ranked = evaluations
    .filter((e) => e.total !== null)
    .slice()
    .sort((a, b) => (b.total as number) - (a.total as number) || a.row.rank - b.row.rank);
  // Competition ranking: ties share a rank and the next candidate skips the tied places (1, 1, 3).
  let previousTotal: number | null = null;
  let currentRank = 0;
  ranked.forEach((e, index) => {
    if (previousTotal === null || e.total !== previousTotal) {
      currentRank = index + 1;
      previousTotal = e.total;
    }
    e.rankByTotal = currentRank;
  });

  return evaluations;
}

/** Display order: complete evaluations by score (ties keep GenRank order), then incomplete by GenRank rank. */
export function sortEvaluations(evaluations: CandidateEvaluation[]): CandidateEvaluation[] {
  return evaluations.slice().sort((a, b) => {
    if (a.total === null && b.total === null) return a.row.rank - b.row.rank;
    if (a.total === null) return 1;
    if (b.total === null) return -1;
    if (b.total !== a.total) return b.total - a.total;
    return a.row.rank - b.row.rank;
  });
}

export function setFeatureState(
  candidate: CandidateState,
  requirementId: string,
  next: FeatureState,
): CandidateState {
  return { ...candidate, features: { ...candidate.features, [requirementId]: next } };
}

export function nextFeatureState(current: FeatureState | undefined): FeatureState {
  switch (current ?? 'unconfirmed') {
    case 'unconfirmed':
      return 'confirmed';
    case 'confirmed':
      return 'missing';
    default:
      return 'unconfirmed';
  }
}

export { SHORTLIST_MAX, SHORTLIST_MIN };
