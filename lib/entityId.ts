/**
 * Brand entity ids are UUIDs or slugs (Korean slugs arrive percent-encoded).
 * Both the /b/[id] page and the /api/genrank/entity proxy validate with the same rules so a
 * crafted path can never reach the upstream URL as a traversal segment.
 */
export const ENTITY_ID_RAW_RE = /^[A-Za-z0-9._~%-]{1,128}$/;
export const ENTITY_ID_DECODED_RE = /^[\p{L}\p{N} ._~%-]+$/u;

export type EntityIdCheck =
  | { ok: true; id: string }
  | { ok: false; reason: 'missing' | 'encoding' | 'length' | 'chars' | 'format' };

export function checkEntityIdParam(raw: string | null | undefined): EntityIdCheck {
  if (!raw) return { ok: false, reason: 'missing' };
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return { ok: false, reason: 'encoding' };
  }
  if (decoded.length < 1 || decoded.length > 128) return { ok: false, reason: 'length' };
  if (/[\\/\0-\x1f\x7f]/.test(decoded) || decoded.includes('..')) return { ok: false, reason: 'chars' };
  if (!ENTITY_ID_RAW_RE.test(raw) && !ENTITY_ID_DECODED_RE.test(decoded)) {
    return { ok: false, reason: 'format' };
  }
  return { ok: true, id: decoded };
}

export function entityIdErrorMessage(reason: Exclude<EntityIdCheck, { ok: true }>['reason']): string {
  switch (reason) {
    case 'missing':
      return 'id(브랜드 ID 또는 슬러그) 파라미터가 필요합니다.';
    case 'encoding':
      return 'id 인코딩이 올바르지 않습니다.';
    case 'length':
      return 'id 길이가 올바르지 않습니다.';
    case 'chars':
      return 'id에 사용할 수 없는 문자가 있습니다.';
    default:
      return 'id 형식이 올바르지 않습니다.';
  }
}
