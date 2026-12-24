import 'server-only';

import type {
  CategoriesResponse,
  CategoryQuestionsResponse,
  CategoryRankingsResponse,
  EntityOverviewResponse,
  Language,
  RunsResponse,
} from './types';

/**
 * Server-only client for the GenRank.com API v2.
 *
 * - The API key is read from process.env.GENRANK_API_KEY on the server and is never
 *   sent to the browser. Nothing in this module may be imported from a Client Component.
 * - Every upstream request carries exactly one `language` (ko | en | ja); indexes never mix.
 * - Responses are cached in Next's Data Cache for one hour (`next: { revalidate: 3600 }`),
 *   which keeps us far below the key's per-minute quota.
 */
export const GENRANK_BASE_URL =
  process.env.GENRANK_API_BASE_URL?.replace(/\/+$/, '') || 'https://www.genrank.com/api/v2';

export {
  GENRANK_ATTRIBUTION,
  GENRANK_DOCS_URL,
  GENRANK_SITE_URL,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
} from './urls';

export const REVALIDATE_SECONDS = 3600;

export const LANGUAGES: readonly Language[] = ['ko', 'en', 'ja'] as const;

export function isLanguage(value: unknown): value is Language {
  return value === 'ko' || value === 'en' || value === 'ja';
}

export type {
  GenRankErrorCode,
  QuotaInfo,
  SerializedGenRankError,
} from './error-types';
export type { Language } from './types';
import type { GenRankErrorCode, QuotaInfo, SerializedGenRankError } from './error-types';

export class GenRankError extends Error {
  readonly code: GenRankErrorCode;
  readonly status: number;
  readonly retryAfterSeconds?: number;
  readonly retryAt?: string;
  readonly quota?: QuotaInfo;

  constructor(
    code: GenRankErrorCode,
    message: string,
    status: number,
    extra?: { retryAfterSeconds?: number; retryAt?: string; quota?: QuotaInfo },
  ) {
    super(message);
    this.name = 'GenRankError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
    this.retryAt = extra?.retryAt;
    this.quota = extra?.quota;
  }

  toJSON(): SerializedGenRankError {
    return {
      code: this.code,
      status: this.status,
      message: this.message,
      ...(this.retryAfterSeconds !== undefined ? { retryAfterSeconds: this.retryAfterSeconds } : {}),
      ...(this.retryAt ? { retryAt: this.retryAt } : {}),
      ...(this.quota ? { quota: this.quota } : {}),
    };
  }
}

export function serializeError(error: unknown): SerializedGenRankError {
  if (error instanceof GenRankError) return error.toJSON();
  return {
    code: 'UPSTREAM_ERROR',
    status: 502,
    message: 'GenRank.com 응답을 처리하는 중 예기치 않은 오류가 발생했습니다.',
  };
}

export interface GenRankResult<T> {
  data: T;
  quota: QuotaInfo;
}

export interface QuotaHeaders {
  [key: string]: string;
}

function toInt(value: string | null): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function readQuota(headers: Headers): QuotaInfo {
  return {
    rateLimit: toInt(headers.get('x-ratelimit-limit')),
    rateRemaining: toInt(headers.get('x-ratelimit-remaining')),
    rateReset: toInt(headers.get('x-ratelimit-reset')),
    quotaLimit: toInt(headers.get('x-quota-limit')),
    quotaRemaining: toInt(headers.get('x-quota-remaining')),
    quotaMonthLimit: toInt(headers.get('x-quota-month-limit')),
    quotaMonthRemaining: toInt(headers.get('x-quota-month-remaining')),
    stale: headers.get('x-genrank-stale'),
  };
}

/** Headers a Route Handler mirrors back to its caller (never includes the API key). */
export function quotaResponseHeaders(quota: QuotaInfo): QuotaHeaders {
  const headers: QuotaHeaders = { 'X-Data-Source': 'GenRank.com' };
  if (quota.rateLimit !== null) headers['X-GenRank-RateLimit-Limit'] = String(quota.rateLimit);
  if (quota.rateRemaining !== null) headers['X-GenRank-RateLimit-Remaining'] = String(quota.rateRemaining);
  if (quota.rateReset !== null) headers['X-GenRank-RateLimit-Reset'] = String(quota.rateReset);
  if (quota.quotaLimit !== null) headers['X-GenRank-Quota-Limit'] = String(quota.quotaLimit);
  if (quota.quotaRemaining !== null) headers['X-GenRank-Quota-Remaining'] = String(quota.quotaRemaining);
  if (quota.quotaMonthLimit !== null) headers['X-GenRank-Quota-Month-Limit'] = String(quota.quotaMonthLimit);
  if (quota.quotaMonthRemaining !== null)
    headers['X-GenRank-Quota-Month-Remaining'] = String(quota.quotaMonthRemaining);
  if (quota.stale) headers['X-GenRank-Stale'] = quota.stale;
  return headers;
}

type QueryParams = Record<string, string | number | undefined | null>;

interface UpstreamErrorBody {
  error?: string;
  code?: string;
  retry_after_seconds?: number;
  retry_at?: string;
}

type NextFetchInit = RequestInit & { next?: { revalidate?: number } };

function mapUpstreamCode(status: number, upstreamCode?: string): GenRankErrorCode {
  if (upstreamCode === 'RATE_LIMITED' || upstreamCode === 'QUOTA_EXCEEDED') return upstreamCode;
  if (upstreamCode === 'UNAVAILABLE') return 'UNAVAILABLE';
  if (upstreamCode === 'UNAUTHORIZED') return 'UNAUTHORIZED';
  if (upstreamCode === 'FORBIDDEN') return 'FORBIDDEN';
  if (upstreamCode === 'NOT_FOUND') return 'NOT_FOUND';
  if (upstreamCode === 'WEEK_NOT_MEASURED') return 'WEEK_NOT_MEASURED';
  if (upstreamCode === 'GONE') return 'GONE';
  if (upstreamCode === 'VALIDATION_ERROR') return 'VALIDATION_ERROR';
  if (upstreamCode === 'UNKNOWN_REGION') return 'UNKNOWN_REGION';
  switch (status) {
    case 400:
      return 'VALIDATION_ERROR';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 410:
      return 'GONE';
    case 429:
      return 'RATE_LIMITED';
    case 503:
      return 'UNAVAILABLE';
    default:
      return 'UPSTREAM_ERROR';
  }
}

function defaultStatusFor(code: GenRankErrorCode): number {
  switch (code) {
    case 'API_KEY_MISSING':
      return 503;
    case 'RATE_LIMITED':
    case 'QUOTA_EXCEEDED':
      return 429;
    case 'UNAVAILABLE':
    case 'NETWORK_ERROR':
      return 503;
    case 'UNAUTHORIZED':
      return 401;
    case 'FORBIDDEN':
      return 403;
    case 'NOT_FOUND':
    case 'WEEK_NOT_MEASURED':
    case 'GONE':
      return 404;
    case 'VALIDATION_ERROR':
    case 'UNKNOWN_REGION':
      return 400;
    default:
      return 502;
  }
}

export function getConfiguredKey(): string | null {
  const key = process.env.GENRANK_API_KEY?.trim();
  return key ? key : null;
}

export async function genrankGet<T>(
  path: string,
  params: QueryParams,
  options?: { revalidate?: number },
): Promise<GenRankResult<T>> {
  const apiKey = getConfiguredKey();
  if (!apiKey) {
    throw new GenRankError(
      'API_KEY_MISSING',
      'GENRANK_API_KEY가 설정되지 않았습니다. 서버 환경변수에 GenRank.com API 키를 넣어 주세요.',
      503,
    );
  }

  const url = new URL(`${GENRANK_BASE_URL}${path}`);
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(name, String(value));
  }

  // One language per request. The API refuses requests without it; guard anyway.
  if (!url.searchParams.get('language')) {
    throw new GenRankError('VALIDATION_ERROR', 'language 파라미터가 필요합니다.', 400);
  }

  const init: NextFetchInit = {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
    next: { revalidate: options?.revalidate ?? REVALIDATE_SECONDS },
    redirect: 'follow',
  };

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new GenRankError(
      'NETWORK_ERROR',
      'GenRank.com 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      503,
    );
  }

  const quota = readQuota(response.headers);

  if (!response.ok) {
    let body: UpstreamErrorBody | null = null;
    try {
      body = (await response.json()) as UpstreamErrorBody;
    } catch {
      body = null;
    }
    const code = mapUpstreamCode(response.status, body?.code);
    const retryHeader = response.headers.get('retry-after');
    const retryAfterSeconds =
      body?.retry_after_seconds ?? (retryHeader !== null ? Number(retryHeader) : undefined);
    const message =
      code === 'API_KEY_MISSING'
        ? 'GENRANK_API_KEY가 설정되지 않았습니다.'
        : code === 'UNAUTHORIZED'
          ? 'GenRank API 키가 거부되었습니다. 키가 중지·교체·만료되지 않았는지 확인해 주세요.'
          : code === 'RATE_LIMITED'
            ? 'GenRank API 요청 한도(분당)를 초과했습니다.'
            : code === 'QUOTA_EXCEEDED'
              ? 'GenRank API 일일 또는 월간 사용 한도를 모두 사용했습니다.'
              : code === 'UNAVAILABLE'
                ? 'GenRank 인덱스가 일시적으로 응답하지 않습니다.'
                : code === 'NOT_FOUND' || code === 'WEEK_NOT_MEASURED' || code === 'GONE'
                  ? '요청한 카테고리·브랜드를 GenRank 인덱스에서 찾지 못했습니다.'
                  : body?.error || 'GenRank.com 요청이 실패했습니다.';

    throw new GenRankError(code, message, response.status, {
      retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
      retryAt: body?.retry_at,
      quota,
    });
  }

  let data: T;
  try {
    data = (await response.json()) as T;
  } catch {
    throw new GenRankError('UPSTREAM_ERROR', 'GenRank.com 응답을 해석하지 못했습니다.', 502, { quota });
  }

  return { data, quota };
}

function encodePathPart(value: string): string {
  return encodeURIComponent(value);
}

export interface CategoryQuery {
  language: Language;
  q?: string;
  limit?: number;
  offset?: number;
}

export async function getCategories({
  language,
  q,
  limit = 30,
  offset = 0,
}: CategoryQuery): Promise<GenRankResult<CategoriesResponse>> {
  return genrankGet<CategoriesResponse>('/categories', {
    language,
    q,
    limit,
    offset,
  });
}

export interface CategoryRankingsQuery {
  language: Language;
  limit?: number;
  offset?: number;
  week?: string;
}

export async function getCategoryRankings(
  key: string,
  { language, limit = 50, offset = 0, week }: CategoryRankingsQuery,
): Promise<GenRankResult<CategoryRankingsResponse>> {
  return genrankGet<CategoryRankingsResponse>(
    `/categories/${encodePathPart(key)}/rankings`,
    { language, limit, offset, week },
  );
}

export async function getCategoryQuestions(
  key: string,
  { language, limit = 30 }: { language: Language; limit?: number },
): Promise<GenRankResult<CategoryQuestionsResponse>> {
  return genrankGet<CategoryQuestionsResponse>(`/categories/${encodePathPart(key)}/questions`, {
    language,
    status: 'active',
    limit,
  });
}

export async function getEntityOverview(
  id: string,
  { language }: { language: Language },
): Promise<GenRankResult<EntityOverviewResponse>> {
  return genrankGet<EntityOverviewResponse>(`/entities/${encodePathPart(id)}/overview`, {
    language,
  });
}

export async function getRuns({
  language,
  weeks = 4,
}: {
  language: Language;
  weeks?: number;
}): Promise<GenRankResult<RunsResponse>> {
  return genrankGet<RunsResponse>(
    '/runs',
    { language, scope: 'national', weeks },
    { revalidate: 3600 },
  );
}

export function defaultStatus(error: GenRankError): number {
  return defaultStatusFor(error.code);
}
