import { GENRANK_ATTRIBUTION, GENRANK_DOCS_URL, GENRANK_SITE_URL } from '@/lib/urls';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer-inner">
        <div>
          <p>
            <strong>{GENRANK_ATTRIBUTION}</strong> — 순위, 점수, 질문, 인용 출처 데이터의 출처는 GenRank.com입니다.
          </p>
          <p style={{ marginTop: 6 }}>
            이 앱의 가중 종합점수는 구매 담당자가 입력한 예산·기능·평가 기준으로 계산한 자체 평가이며
            GenRank.com의 순위가 아닙니다. GenRank.com은 이 앱이나 특정 브랜드를 보증하지 않습니다.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px' }}>
          <a href={GENRANK_SITE_URL} target="_blank" rel="noopener noreferrer">
            GenRank.com
          </a>
          <a href={GENRANK_DOCS_URL} target="_blank" rel="noopener noreferrer">
            API v2 문서
          </a>
          <a
            href="https://www.genrank.com/terms#data-license"
            target="_blank"
            rel="noopener noreferrer"
          >
            데이터 이용 조건
          </a>
        </div>
      </div>
    </footer>
  );
}
