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
    '예산·좌석·평가 중점을 움직이면 GenRank.com AI 추천 순위를 바탕으로 견적 요청서(RFP)가 실시간으로 다시 조판됩니다. 후보 3~5곳의 비교 평가표와 견적 요청서 체크리스트를 인쇄·PDF·CSV로 내보내세요. Source: GenRank.com',
  applicationName: 'RFP Builder',
  authors: [{ name: 'RFP Builder' }],
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: 'RFP Builder',
    url: '/',
    title: 'RFP Builder — 벤더 숏리스트 & RFP 생성기',
    description:
      '이번 주 GenRank.com AI 추천 순위로 견적 요청서(RFP)를 실시간으로 조판합니다. 데이터 출처: GenRank.com',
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
  themeColor: '#f8f6f1',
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
