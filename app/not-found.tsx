import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="page">
      <section className="status-panel">
        <span className="status-code">404 · NOT_FOUND</span>
        <h2>페이지를 찾을 수 없습니다</h2>
        <p className="status-body">
          주소의 카테고리 키나 브랜드 ID가 올바르지 않거나, GenRank 인덱스에서 제거된 항목일 수 있습니다.
          카테고리 목록에서 다시 선택해 주세요.
        </p>
        <div className="status-actions">
          <Link className="btn btn-primary" href="/">
            카테고리 선택으로
          </Link>
        </div>
      </section>
    </main>
  );
}
