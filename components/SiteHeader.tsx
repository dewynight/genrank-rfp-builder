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
          <span>RFP Builder</span>
          <span className="brand-sub">벤더 숏리스트 &amp; 견적 요청서</span>
        </Link>
        <nav className="site-nav" aria-label="주요 메뉴">
          <Link href="/#categories">카테고리</Link>
          <Link href="/#sample" className="nav-optional">
            샘플 RFP
          </Link>
          <Link href="/#insights" className="nav-optional">
            인사이트
          </Link>
          <Link href="/#how" className="nav-optional">
            이용 방법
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
