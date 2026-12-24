import type { NextRequest } from 'next/server';

import { getCategories } from '@/lib/genrank';
import {
  jsonError,
  jsonOk,
  parseIntegerParam,
  parseLanguageParam,
  parseQueryParam,
} from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/genrank/categories?language=ko&q=협업&limit=30&offset=0
 * Server-side proxy for GenRank.com API v2 `GET /categories`.
 */
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const language = parseLanguageParam(params.get('language'));
    const q = parseQueryParam(params.get('q'));
    const limit = parseIntegerParam(params.get('limit'), 'limit', { min: 1, max: 100, fallback: 30 });
    const offset = parseIntegerParam(params.get('offset'), 'offset', { min: 0, max: 10000, fallback: 0 });

    const { data, quota } = await getCategories({ language, q, limit, offset });
    return jsonOk(data, quota);
  } catch (error) {
    return jsonError(error);
  }
}
