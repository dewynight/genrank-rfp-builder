import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ApiKeyMissing } from '@/components/ApiKeyMissing';
import { ErrorScreen } from '@/components/ErrorScreen';
import { JsonLd } from '@/components/JsonLd';
import { Builder } from '@/components/builder/Builder';
import {
  GenRankError,
  getCategoryQuestions,
  getCategoryRankings,
  serializeError,
} from '@/lib/genrank';
import { buildCategoryInsight } from '@/lib/insights';
import { buildOgUrl } from '@/lib/og';
import { findCuratedCategory, getRequirementSeeds } from '@/lib/presets';
import { siteOrigin } from '@/lib/site';
import { genrankCategoryUrl, genrankEntityUrl } from '@/lib/urls';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ key: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CATEGORY_KEY_RE = /^[a-z0-9][a-z0-9-]{1,80}$/;

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const raw = await params;
  const key = safeDecode(raw.key);
  const curated = findCuratedCategory(key);
  const fallbackName = curated?.name ?? key;

  if (!CATEGORY_KEY_RE.test(key)) {
    return { title: `${fallbackName} 숏리스트 & RFP 생성기` };
  }

  try {
    const { data } = await getCategoryRankings(key, { language: 'ko', limit: 5 });
    const name = data.category.name_ko ?? data.category.name_en;
    const leaders = data.rankings
      .slice(0, 3)
      .map((r) => r.name)
      .join(', ');
    const title = `${name} 도입 벤더 숏리스트 & RFP 생성기`;
    const description = `${data.week_start} 주차 GenRank.com 한국 인덱스 기준. ${name} 상위 브랜드(${leaders}) 중 3~5곳을 골라 가중 평가표와 견적 요청서(RFP)를 만드세요. Source: GenRank.com`;
    const og = buildOgUrl({
      kicker: 'VENDOR SHORTLIST & RFP',
      title: `${name} 숏리스트 & RFP`,
      sub: `GenRank.com ${data.week_start} 주차 · AI 추천 상위 후보 비교 평가표와 견적 요청서`,
    });
    return {
      title,
      description,
      alternates: { canonical: `/c/${key}` },
      openGraph: {
        type: 'website',
        locale: 'ko_KR',
        title,
        description,
        url: `/c/${key}`,
        images: [{ url: og, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [og],
      },
    };
  } catch {
    return {
      title: `${fallbackName} 도입 벤더 숏리스트 & RFP 생성기`,
      description: `${fallbackName} 카테고리에서 구매 요구조건을 입력해 후보 3~5곳의 비교 평가표와 견적 요청서(RFP)를 만듭니다. 데이터 출처: GenRank.com`,
    };
  }
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
  const raw = await params;
  const key = safeDecode(raw.key);
  const sp = await searchParams;

  if (!CATEGORY_KEY_RE.test(key)) notFound();

  const curated = findCuratedCategory(key);
  const addId = firstParam(sp.add);
  const candidatesRaw = firstParam(sp.candidates);
  const initialCandidates = candidatesRaw
    ? candidatesRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5)
    : undefined;

  try {
    const [rankingsRes, questionsRes] = await Promise.all([
      getCategoryRankings(key, { language: 'ko', limit: 50 }),
      getCategoryQuestions(key, { language: 'ko', limit: 30 }).catch(() => null),
    ]);

    const data = rankingsRes.data;
    const name = data.category.name_ko ?? data.category.name_en;
    const nameEn = data.category.name_en;
    const questions = questionsRes?.data.questions ?? [];
    const seedRequirements = getRequirementSeeds(key);
    const insight = buildCategoryInsight(data);

    const origin = siteOrigin();
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${name} — GenRank.com ${data.week_start} 주차 AI 추천 순위`,
      description: `GenRank.com 한국 인덱스 ${data.week_start} 주차 ${name} 카테고리 순위 상위 ${data.rankings.length}곳`,
      url: `${origin}/c/${key}`,
      isBasedOn: {
        '@type': 'Dataset',
        name: 'GenRank.com 한국 인덱스',
        creator: { '@type': 'Organization', name: 'GenRank.com' },
        url: genrankCategoryUrl(key),
      },
      itemListElement: data.rankings.slice(0, 10).map((row) => ({
        '@type': 'ListItem',
        position: row.rank,
        name: row.name,
        url: `${origin}/b/${row.id}`,
        sameAs: genrankEntityUrl(row.slug),
      })),
    };

    return (
      <main className="page">
        <Builder
          categoryKey={key}
          categoryName={name}
          categoryNameEn={nameEn}
          weekStart={data.week_start}
          previousWeek={data.previous_week}
          methodologyVersion={data.methodology_version}
          totalBrands={data.total}
          rows={data.rankings}
          questions={questions}
          seedRequirements={seedRequirements}
          initialAdd={addId}
          initialCandidates={initialCandidates}
          insight={insight}
        />
        <JsonLd data={jsonLd} />
      </main>
    );
  } catch (error) {
    if (error instanceof GenRankError) {
      if (error.code === 'NOT_FOUND' || error.code === 'GONE' || error.code === 'WEEK_NOT_MEASURED') {
        notFound();
      }
      if (error.code === 'API_KEY_MISSING') {
        return (
          <main className="page">
            <nav className="breadcrumb" aria-label="경로">
              <Link href="/">카테고리</Link>
              <span className="sep">/</span>
              <span>{curated?.name ?? key}</span>
            </nav>
            <div className="page-title-row" style={{ marginBottom: 26 }}>
              <div>
                <p className="eyebrow">숏리스트 &amp; RFP 빌더</p>
                <h1>{curated?.name ?? key}</h1>
                <div className="page-meta">
                  <span>GenRank.com 한국 인덱스</span>
                  <span>카테고리 키 {key}</span>
                </div>
              </div>
              <a className="source-chip" href={genrankCategoryUrl(key)} target="_blank" rel="noopener noreferrer">
                GenRank.com 원문 페이지
              </a>
            </div>
            <ApiKeyMissing
              context={`'${curated?.name ?? key}' 카테고리의 GenRank.com 순위와 브랜드 정보를 불러오려면 서버에 API 키가 필요합니다.`}
            />
          </main>
        );
      }
      return (
        <main className="page">
          <ErrorScreen error={error.toJSON()} fallbackHref="/" />
        </main>
      );
    }
    return (
      <main className="page">
        <ErrorScreen error={serializeError(error)} fallbackHref="/" />
      </main>
    );
  }
}
