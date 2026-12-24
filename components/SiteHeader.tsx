import Link from 'next/link';

import { GENRANK_DOCS_URL, GENRANK_SITE_URL } from '@/lib/urls';

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href="/" className="brand" aria-label="RFP Builder 홈">
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className="brand-word">RFP Builder</span>
          <span className="brand-sub">GenRank.com 기반 벤더 숏리스트 &amp; 견적 요청서</span>
        </Link>
        <nav className="site-nav" aria-label="주요 메뉴">
          <Link href="/#studio">RFP 스튜디오</Link>
          <Link href="/#reading" className="nav-optional">
            이번 주 읽기
          </Link>
          <Link href="/#categories">카테고리</Link>
          <Link href="/#watchlist" className="nav-optional">
            내 문서함
          </Link>
          <a href={GENRANK_SITE_URL} target="_blank" rel="noopener noreferrer" className="nav-optional">
            GenRank.com
          </a>
          <a href={GENRANK_DOCS_URL} target="_blank" rel="noopener noreferrer" className="nav-optional">
            API v2 문서
          </a>
        </nav>
      </div>
    </header>
  );
}
