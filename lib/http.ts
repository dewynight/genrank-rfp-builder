import { NextResponse } from 'next/server';

import {
  GenRankError,
  isLanguage,
  quotaResponseHeaders,
  serializeError,
  type Language,
  type QuotaInfo,
} from './genrank';

export const PUBLIC_CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=600';

export function jsonOk<T>(data: T, quota: QuotaInfo): NextResponse {
  return NextResponse.json(data, {
    status: 200,
    headers: {
      ...quotaResponseHeaders(quota),
      'Cache-Control': PUBLIC_CACHE_CONTROL,
    },
  });
}

export function jsonError(error: unknown): NextResponse {
  if (error instanceof GenRankError) {
    const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
    if (error.quota) Object.assign(headers, quotaResponseHeaders(error.quota));
    if (error.retryAfterSeconds !== undefined) headers['Retry-After'] = String(error.retryAfterSeconds);
    return NextResponse.json(error.toJSON(), { status: error.status, headers });
  }
  const serialized = serializeError(error);
  return NextResponse.json(serialized, {
    status: serialized.status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export function validationError(message: string): GenRankError {
  return new GenRankError('VALIDATION_ERROR', message, 400);
}

export function parseLanguageParam(value: string | null): Language {
  if (value === null || value === '') return 'ko';
  if (!isLanguage(value)) {
    throw validationError('language는 ko, en, ja 중 하나여야 합니다.');
  }
  return value;
}

export function parseIntegerParam(
  value: string | null,
  name: string,
  opts: { min: number; max: number; fallback: number },
): number {
  if (value === null || value === '') return opts.fallback;
  if (!/^-?\d+$/.test(value)) throw validationError(`${name}는 정수여야 합니다.`);
  const n = Number(value);
  if (n < opts.min || n > opts.max) throw validationError(`${name}는 ${opts.min}~${opts.max} 범위여야 합니다.`);
  return n;
}

const CATEGORY_KEY_RE = /^[a-z0-9][a-z0-9-]{1,80}$/;
const WEEK_RE = /^\d{4}-\d{2}-\d{2}$/;
const ENTITY_ID_RE = /^[A-Za-z0-9._~%-]{1,128}$/;

export function parseCategoryKeyParam(value: string | null): string {
  if (!value) throw validationError('key(카테고리 키) 파라미터가 필요합니다.');
  if (!CATEGORY_KEY_RE.test(value)) throw validationError('key 형식이 올바르지 않습니다.');
  return value;
}

export function parseWeekParam(value: string | null): string | undefined {
  if (!value) return undefined;
  if (!WEEK_RE.test(value)) throw validationError('week는 YYYY-MM-DD 형식이어야 합니다.');
  return value;
}

/**
 * Entity ids are UUIDs or slugs. Korean slugs may arrive percent-encoded or as Hangul;
 * both are accepted here and percent-encoded exactly once when the upstream URL is built.
 */
export function parseEntityIdParam(value: string | null): string {
  if (!value) throw validationError('id(브랜드 ID 또는 슬러그) 파라미터가 필요합니다.');
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw validationError('id 인코딩이 올바르지 않습니다.');
  }
  if (decoded.length < 1 || decoded.length > 128) throw validationError('id 길이가 올바르지 않습니다.');
  if (/[\\/\0-\x1f]/.test(decoded) || decoded.includes('..')) {
    throw validationError('id에 사용할 수 없는 문자가 있습니다.');
  }
  if (!ENTITY_ID_RE.test(value) && !/^[\p{L}\p{N} ._~%-]+$/u.test(decoded)) {
    throw validationError('id 형식이 올바르지 않습니다.');
  }
  return decoded;
}

export function parseQueryParam(value: string | null): string | undefined {
  if (value === null || value.trim() === '') return undefined;
  const q = value.trim();
  if (q.length < 2 || q.length > 100) throw validationError('q는 2~100자여야 합니다.');
  return q;
}
