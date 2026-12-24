import type { NextRequest } from 'next/server';

import { getEntityOverview } from '@/lib/genrank';
import { jsonError, jsonOk, parseEntityIdParam, parseLanguageParam } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/genrank/entity?id=<entity id or slug>&language=ko
 * Server-side proxy for GenRank.com API v2 `GET /entities/{id}/overview`.
 */
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const id = parseEntityIdParam(params.get('id'));
    const language = parseLanguageParam(params.get('language'));

    const { data, quota } = await getEntityOverview(id, { language });
    return jsonOk(data, quota);
  } catch (error) {
    return jsonError(error);
  }
}
