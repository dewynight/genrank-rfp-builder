import { readFile } from 'node:fs/promises';

import type { NextRequest } from 'next/server';
import { ImageResponse } from 'next/og';

import { buildFlipDiagnosis, type FlipDiagnosis } from '@/lib/flip';
import { formatNumber, formatScore } from '@/lib/format';
import { getCategoryRankings } from '@/lib/genrank';
import {
  STUDIO_CATEGORY_META,
  STUDIO_TOP_N,
  type StudioCategoryData,
} from '@/lib/studio';
import { isValidStudioCategory, parseStudioShareParams, type StudioShareState } from '@/lib/studio-params';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

let fontPromise: Promise<Buffer> | null = null;
let fontFailureLogged = false;

function loadFont(): Promise<Buffer> {
  if (!fontPromise) {
    fontPromise = readFile(new URL('../../../assets/fonts/NotoSansKR-Subset.ttf', import.meta.url));
  }
  return fontPromise;
}

function clean(value: string | null, max: number, fallback: string): string {
  const text = (value ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return fallback;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

const OG_HEADERS = {
  'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
};

function BrandMark() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', width: 32, height: 32 }}>
      <div style={{ width: 14, height: 14, background: '#1E4D3B', margin: 1 }} />
      <div style={{ width: 14, height: 14, background: '#1E4D3B', opacity: 0.45, margin: 1 }} />
      <div style={{ width: 14, height: 14, background: '#1E4D3B', opacity: 0.45, margin: 1 }} />
      <div style={{ width: 14, height: 14, background: '#1E4D3B', margin: 1 }} />
    </div>
  );
}

function defaultCard(params: URLSearchParams, fonts: { name: string; data: ArrayBuffer; style: 'normal'; weight: 400 }[] | undefined) {
  const kicker = clean(params.get('kicker'), 40, 'VENDOR SHORTLIST & RFP');
  const title = clean(params.get('title'), 70, '벤더 숏리스트 & RFP 생성기');
  const sub = clean(
    params.get('sub'),
    110,
    '요구조건을 고르면 비교 평가표와 견적 요청서가 바로 나옵니다.',
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#F6F5F1',
          color: '#1C1D1F',
          padding: '64px 72px 56px',
          fontFamily: fonts ? 'NotoKR' : 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <BrandMark />
            <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '0.06em' }}>RFP BUILDER</div>
          </div>
          <div style={{ fontSize: 22, color: '#5E6165' }}>Source: GenRank.com</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#1E4D3B', letterSpacing: '0.08em' }}>
            {kicker}
          </div>
          <div
            style={{
              marginTop: 18,
              fontSize: title.length > 30 ? 58 : 70,
              fontWeight: 700,
              lineHeight: 1.24,
              letterSpacing: '-0.02em',
              maxWidth: 1030,
            }}
          >
            {title}
          </div>
          <div style={{ marginTop: 22, fontSize: 28, color: '#5E6165', lineHeight: 1.4, maxWidth: 980 }}>{sub}</div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '2px solid #1C1D1F',
            paddingTop: 20,
            fontSize: 22,
            color: '#5E6165',
          }}
        >
          <div>벤더 숏리스트 · 가중 평가표 · 견적 요청서(RFP)</div>
          <div>genrank.com API v2 · 한국 인덱스 주간 기준</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts,
      headers: OG_HEADERS,
    },
  );
}

function flipCard(
  diag: FlipDiagnosis,
  state: StudioShareState,
  categoryName: string,
  methodologyVersion: string,
  fonts: { name: string; data: ArrayBuffer; style: 'normal'; weight: 400 }[] | undefined,
) {
  const flips = diag.flips.slice(0, 3);
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#F8F6F1',
          color: '#1B1B18',
          padding: '44px 60px 38px',
          fontFamily: fonts ? 'NotoKR' : 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <BrandMark />
            <div style={{ fontSize: 21, fontWeight: 700, letterSpacing: '0.06em' }}>RFP BUILDER</div>
            <div style={{ fontSize: 19, color: '#5d5b54', letterSpacing: '0.08em' }}>· RANK-FLIP CARD</div>
          </div>
          <div style={{ fontSize: 19, color: '#5d5b54' }}>Source: GenRank.com</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 19, fontWeight: 700, color: '#1c4532', letterSpacing: '0.05em' }}>
            {`${clean(categoryName, 26, '카테고리')} · ${diag.weekStart} 주차 · 노출 ${state.focus} : 모멘텀 ${100 - state.focus}`}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 12 }}>
            <div style={{ display: 'flex', flexDirection: 'column', width: 470 }}>
              <div style={{ fontSize: 18, color: '#5d5b54' }}>AI 추천 1위 (GenRank)</div>
              <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.18 }}>
                {clean(diag.topLeader.name, 16, '—')}
              </div>
              <div style={{ fontSize: 17, color: '#5d5b54' }}>
                {`${formatScore(diag.topLeader.score)}점 · GenRank 1위`}
              </div>
            </div>
            <div style={{ fontSize: 40, color: '#8a877d' }}>→</div>
            <div style={{ display: 'flex', flexDirection: 'column', width: 520 }}>
              <div style={{ fontSize: 18, color: '#5d5b54' }}>
                {`우리 조건 예시 1위${diag.leaderChanged ? ' · 역전' : ''}`}
              </div>
              <div
                style={{
                  fontSize: 46,
                  fontWeight: 700,
                  lineHeight: 1.18,
                  color: diag.leaderChanged ? '#8b2e25' : '#1c4532',
                }}
              >
                {clean(diag.weightedLeader.row.name, 16, '—')}
              </div>
              <div style={{ fontSize: 17, color: '#5d5b54' }}>
                {`GenRank ${diag.weightedLeader.row.rank}위 → 예시 1위 · 가중 ${formatNumber(diag.weightedLeader.weighted, 1)}점`}
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            borderTop: '2px solid #1B1B18',
            paddingTop: 14,
            minHeight: 128,
          }}
        >
          {flips.length === 0 ? (
            <div style={{ fontSize: 23, color: '#1b1b18' }}>
              {`선택한 후보 ${diag.pickedCount}곳의 순서가 GenRank 순위와 같습니다.`}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {flips.map((f) => (
                <div
                  key={f.row.id}
                  style={{ display: 'flex', alignItems: 'center', gap: 14, height: 40, fontSize: 22 }}
                >
                  <div
                    style={{
                      display: 'flex',
                      width: 66,
                      justifyContent: 'center',
                      background: f.direction === 'up' ? '#e7efe7' : '#f5e6e2',
                      color: f.direction === 'up' ? '#1c4532' : '#8b2e25',
                      fontWeight: 700,
                      fontSize: 18,
                    }}
                  >
                    {`${f.direction === 'up' ? '▲' : '▼'}${Math.abs(f.delta)}`}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      fontWeight: 700,
                      width: 270,
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {clean(f.row.name, 18, '—')}
                  </div>
                  <div style={{ display: 'flex', color: '#5d5b54' }}>
                    {`GenRank ${f.row.rank}위 → 예시 ${f.weightedRank}위`}
                  </div>
                </div>
              ))}
              {diag.flips.length > 3 ? (
                <div style={{ display: 'flex', fontSize: 17, color: '#8a877d' }}>
                  {`+${diag.flips.length - 3}곳 더`}
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #c5bfae',
            paddingTop: 12,
            fontSize: 16,
            color: '#5d5b54',
          }}
        >
          <div>
            {`월 예산 ${state.budget}만원 · ${state.seats}석 · 후보 ${diag.pickedCount}곳 · 역전 ${diag.flips.length}곳 · v${methodologyVersion}`}
          </div>
          <div>예시 가중 평가(GenRank 공식 순위 아님) · Source: GenRank.com</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts,
      headers: OG_HEADERS,
    },
  );
}

async function resolveFlipCard(
  params: URLSearchParams,
  fonts: { name: string; data: ArrayBuffer; style: 'normal'; weight: 400 }[] | undefined,
) {
  const catKey = params.get('cat') ?? '';
  if (!isValidStudioCategory(catKey)) {
    return defaultCard(params, fonts);
  }
  const meta = STUDIO_CATEGORY_META.find((m) => m.key === catKey);
  if (!meta) return defaultCard(params, fonts);

  try {
    const { data } = await getCategoryRankings(catKey, { language: 'ko', limit: 50 });
    const rows = data.rankings
      .slice()
      .sort((a, b) => a.rank - b.rank)
      .slice(0, STUDIO_TOP_N);
    if (rows.length === 0) return defaultCard(params, fonts);
    const categoryData: StudioCategoryData = {
      key: meta.key,
      tab: meta.tab,
      name: data.category.name_ko ?? data.category.name_en,
      weekStart: data.week_start,
      previousWeek: data.previous_week,
      methodologyVersion: data.methodology_version,
      totalBrands: data.total,
      rows,
      question: null,
      questionTotal: 0,
      seeds: [],
    };
    const state = parseStudioShareParams(
      {
        cat: catKey,
        budget: params.get('budget') ?? undefined,
        seats: params.get('seats') ?? undefined,
        focus: params.get('focus') ?? undefined,
        picks: params.get('picks') ?? undefined,
      },
      [categoryData],
    );
    if (!state) return defaultCard(params, fonts);
    const diag = buildFlipDiagnosis(categoryData, state.picks, state.focus);
    if (!diag) return defaultCard(params, fonts);
    return flipCard(diag, state, categoryData.name, categoryData.methodologyVersion, fonts);
  } catch {
    if (!fontFailureLogged) {
      fontFailureLogged = true;
      console.error('[og] flip card fallback: upstream rankings unavailable');
    }
    return defaultCard(params, fonts);
  }
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  let font: Buffer | null = null;
  try {
    font = await loadFont();
  } catch {
    font = null;
  }

  const fonts = font
    ? [{ name: 'NotoKR', data: font as unknown as ArrayBuffer, style: 'normal' as const, weight: 400 as const }]
    : undefined;

  if (params.get('mode') === 'flip') {
    return resolveFlipCard(params, fonts);
  }
  return defaultCard(params, fonts);
}
