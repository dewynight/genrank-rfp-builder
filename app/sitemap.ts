import type { MetadataRoute } from 'next';

import { CURATED_CATEGORIES } from '@/lib/presets';
import { siteOrigin } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteOrigin();
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    ...CURATED_CATEGORIES.map((cat) => ({
      url: `${base}/c/${cat.key}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
}
