import { readFile } from 'node:fs/promises';

import type { NextRequest } from 'next/server';
import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

let fontPromise: Promise<Buffer> | null = null;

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

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const kicker = clean(params.get('kicker'), 40, 'VENDOR SHORTLIST & RFP');
  const title = clean(params.get('title'), 70, '벤더 숏리스트 & RFP 생성기');
  const sub = clean(
    params.get('sub'),
    110,
    '요구조건을 고르면 비교 평가표와 견적 요청서가 바로 나옵니다.',
  );

  let font: Buffer | null = null;
  try {
    font = await loadFont();
  } catch {
    font = null;
  }

  const fonts = font
    ? [{ name: 'NotoKR', data: font as unknown as ArrayBuffer, style: 'normal' as const, weight: 400 as const }]
    : undefined;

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
            <div style={{ display: 'flex', flexWrap: 'wrap', width: 32, height: 32 }}>
              <div style={{ width: 14, height: 14, background: '#1E4D3B', margin: 1 }} />
              <div style={{ width: 14, height: 14, background: '#1E4D3B', opacity: 0.45, margin: 1 }} />
              <div style={{ width: 14, height: 14, background: '#1E4D3B', opacity: 0.45, margin: 1 }} />
              <div style={{ width: 14, height: 14, background: '#1E4D3B', margin: 1 }} />
            </div>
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
      headers: {
        'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
      },
    },
  );
}
