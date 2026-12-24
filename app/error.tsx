'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="page">
      <section className="status-panel" role="alert">
        <span className="status-code is-danger">UNEXPECTED_ERROR</span>
        <h2>화면을 그리는 중 문제가 생겼습니다</h2>
        <p className="status-body">
          잠시 후 다시 시도해 주세요. 같은 문제가 반복되면 주소와 함께 알려 주세요.
        </p>
        <div className="status-actions">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            다시 시도
          </button>
          <Link className="btn" href="/">
            카테고리 선택으로
          </Link>
        </div>
      </section>
    </main>
  );
}
