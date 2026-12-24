import type { MetadataRoute } from 'next';

import { getCategoryRankings } from '@/lib/genrank';
import { CURATED_CATEGORIES } from '@/lib/presets';
import { siteOrigin } from '@/lib/site';

export const dynamic = 'force-dynamic';

const BRANDS_PER_CATEGORY = 5;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteOrigin();
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    ...CURATED_CATEGORIES.map((cat) => ({
      url: `${base}/c/${cat.key}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];

  // Brand due-diligence pages for the current top brands of each curated category.
  // The rankings call is the same hour-cached fetch the category pages use; if the API is
  // unavailable the sitemap still returns the static entries above.
  const rankings = await Promise.allSettled(
    CURATED_CATEGORIES.map((cat) =>
      getCategoryRankings(cat.key, { language: 'ko', limit: BRANDS_PER_CATEGORY }),
    ),
  );
  const seen = new Set<string>();
  for (const result of rankings) {
    if (result.status !== 'fulfilled') continue;
    for (const row of result.value.data.rankings.slice(0, BRANDS_PER_CATEGORY)) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      entries.push({
        url: `${base}/b/${row.id}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.6,
      });
    }
  }

  return entries;
}
