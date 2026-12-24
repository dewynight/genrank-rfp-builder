/**
 * v4 share-state contract for the RFP studio.
 *
 * The whole studio state (category, budget, seats, weighting focus, picked candidates)
 * is carried in readable query parameters so a shared link restores the exact card:
 *   /?cat=software-ai&budget=300&seats=100&focus=45&picks=id1,id2,id3,id4,id5#studio
 *
 * Everything coming from the URL is validated here: category must be one of the four
 * studio categories, numbers are clamped and snapped to the slider steps, and picks
 * must be 3–5 IDs that exist in that category's top-8 rows. Invalid input never throws;
 * it falls back to the studio defaults.
 */
import {
  STUDIO_CATEGORY_META,
  STUDIO_DEFAULTS,
  STUDIO_LIMITS,
  STUDIO_SHORTLIST_MAX,
  STUDIO_SHORTLIST_MIN,
} from './studio';

export interface StudioShareState {
  categoryKey: string;
  budget: number;
  seats: number;
  focus: number;
  picks: string[];
}

type ParamRecord = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function parseNumber(value: string | undefined): number | null {
  if (!value) return null;
  if (!/^-?\d{1,7}$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return Number.isFinite(n) ? n : null;
}

function clampSnap(
  raw: number | null,
  limits: { min: number; max: number; step: number },
  fallback: number,
): number {
  if (raw === null || !Number.isFinite(raw)) return fallback;
  const clamped = Math.min(limits.max, Math.max(limits.min, raw));
  const snapped = limits.min + Math.round((clamped - limits.min) / limits.step) * limits.step;
  return Math.min(limits.max, Math.max(limits.min, snapped));
}

export function isValidStudioCategory(key: string | undefined | null): key is string {
  if (!key) return false;
  return STUDIO_CATEGORY_META.some((m) => m.key === key);
}

/**
 * Returns null when the URL does not ask for a studio share state (no valid `cat`).
 * Otherwise returns a fully validated state.
 */
export function parseStudioShareParams(
  params: ParamRecord,
  categories: { key: string; rows: { id: string }[] }[],
): StudioShareState | null {
  const catKey = first(params.cat)?.trim();
  if (!isValidStudioCategory(catKey)) return null;
  const category = categories.find((c) => c.key === catKey);
  if (!category) return null;

  const budget = clampSnap(parseNumber(first(params.budget)), STUDIO_LIMITS.budget, STUDIO_DEFAULTS.budget);
  const seats = clampSnap(parseNumber(first(params.seats)), STUDIO_LIMITS.seats, STUDIO_DEFAULTS.seats);
  const focus = clampSnap(parseNumber(first(params.focus)), STUDIO_LIMITS.focus, STUDIO_DEFAULTS.focus);

  const validIds = new Set(category.rows.map((r) => r.id));
  const rawPicks = (first(params.picks) ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  let picks: string[] = [];
  for (const id of rawPicks) {
    if (validIds.has(id) && !picks.includes(id)) picks.push(id);
  }
  picks = picks.slice(0, STUDIO_SHORTLIST_MAX);
  if (picks.length < STUDIO_SHORTLIST_MIN) {
    picks = category.rows.slice(0, STUDIO_SHORTLIST_MAX).map((r) => r.id);
  }
  // Keep GenRank order (category.rows is rank ascending) so shortlistOrder is deterministic.
  picks = category.rows.filter((r) => picks.includes(r.id)).map((r) => r.id);

  return { categoryKey: catKey, budget, seats, focus, picks };
}

export function buildStudioShareQuery(state: StudioShareState): string {
  const params = new URLSearchParams();
  params.set('cat', state.categoryKey);
  params.set('budget', String(state.budget));
  params.set('seats', String(state.seats));
  params.set('focus', String(state.focus));
  params.set('picks', state.picks.join(','));
  return params.toString();
}

export function buildStudioSharePath(state: StudioShareState): string {
  return `/?${buildStudioShareQuery(state)}#studio`;
}

export function buildFlipOgUrl(state: StudioShareState): string {
  return `/api/og?mode=flip&${buildStudioShareQuery(state)}`;
}
