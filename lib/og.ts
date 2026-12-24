/** Builds internal /api/og URLs (relative; resolved against metadataBase). Client-safe. */
export function buildOgUrl(params: { kicker?: string; title: string; sub?: string }): string {
  const search = new URLSearchParams();
  if (params.kicker) search.set('kicker', params.kicker);
  search.set('title', params.title);
  if (params.sub) search.set('sub', params.sub);
  return `/api/og?${search.toString()}`;
}
