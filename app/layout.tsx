import type { Metadata, Viewport } from 'next';

import './globals.css';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { siteOrigin } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: {
    default: 'RFP Builder — 벤더 숏리스트 & RFP 생성기',
    template: '%s | RFP Builder',
  },
  description:
    '예산·규모·필수 기능·가중치를 고르면 GenRank.com AI 추천 순위를 바탕으로 후보 3~5곳의 비교 평가표와 견적 요청서(RFP) 체크리스트를 바로 만듭니다. Source: GenRank.com',
  applicationName: 'RFP Builder',
  authors: [{ name: 'RFP Builder' }],
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: 'RFP Builder',
    url: '/',
    title: 'RFP Builder — 벤더 숏리스트 & RFP 생성기',
    description:
      '요구조건을 고르면 벤더 숏리스트·가중 평가표·견적 요청서 체크리스트가 바로 나옵니다. 데이터 출처: GenRank.com',
    images: [{ url: '/api/og', width: 1200, height: 630, alt: 'RFP Builder — 벤더 숏리스트 & RFP 생성기' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RFP Builder — 벤더 숏리스트 & RFP 생성기',
    description: '요구조건을 고르면 벤더 숏리스트·가중 평가표·견적 요청서 체크리스트가 바로 나옵니다.',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f6f5f1',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SiteHeader />
        <div className="container">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
