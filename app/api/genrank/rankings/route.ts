import type { NextRequest } from 'next/server';

import { getCategoryRankings } from '@/lib/genrank';
import {
  jsonError,
  jsonOk,
  parseCategoryKeyParam,
  parseIntegerParam,
  parseLanguageParam,
  parseWeekParam,
} from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/genrank/rankings?key=software-productivity&language=ko&limit=50&week=2026-12-20
 * Server-side proxy for GenRank.com API v2 `GET /categories/{key}/rankings`.
 */
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const key = parseCategoryKeyParam(params.get('key'));
    const language = parseLanguageParam(params.get('language'));
    const limit = parseIntegerParam(params.get('limit'), 'limit', { min: 1, max: 100, fallback: 50 });
    const offset = parseIntegerParam(params.get('offset'), 'offset', { min: 0, max: 10000, fallback: 0 });
    const week = parseWeekParam(params.get('week'));

    const { data, quota } = await getCategoryRankings(key, { language, limit, offset, week });
    return jsonOk(data, quota);
  } catch (error) {
    return jsonError(error);
  }
}
