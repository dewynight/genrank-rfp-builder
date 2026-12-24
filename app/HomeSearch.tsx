'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import type { SerializedGenRankError } from '@/lib/error-types';
import type { Category, CategoriesResponse } from '@/lib/types';

export function HomeSearch() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [results, setResults] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<SerializedGenRankError | null>(null);
  const [message, setMessage] = useState('');
  const requestSeq = useRef(0);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => inFlight.current?.abort();
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      inFlight.current?.abort();
      requestSeq.current += 1;
      setMessage('카테고리 이름이나 키를 2자 이상 입력해 주세요.');
      setStatus('idle');
      return;
    }
    // Only the newest request may update the screen: an older, slower response must never
    // overwrite the results of a later search.
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;

    setMessage('');
    setStatus('loading');
    setError(null);
    try {
      const res = await fetch(`/api/genrank/categories?language=ko&q=${encodeURIComponent(q)}&limit=20`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (seq !== requestSeq.current) return;
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as SerializedGenRankError | null;
        if (seq !== requestSeq.current) return;
        setError(
          body ?? {
            code: 'UPSTREAM_ERROR',
            status: res.status,
            message: `요청이 실패했습니다 (HTTP ${res.status}).`,
          },
        );
        setStatus('error');
        return;
      }
      const data = (await res.json()) as CategoriesResponse;
      if (seq !== requestSeq.current) return;
      setResults(data.categories ?? []);
      setTotal(data.total ?? data.categories?.length ?? 0);
      setStatus('done');
    } catch {
      if (controller.signal.aborted || seq !== requestSeq.current) return;
      setError({
        code: 'NETWORK_ERROR',
        status: 503,
        message: '검색 요청을 보내지 못했습니다. 네트워크 상태를 확인해 주세요.',
      });
      setStatus('error');
    }
  }

  return (
    <section className="search-panel" aria-labelledby="category-search-title">
      <div className="panel-head" style={{ marginBottom: 10 }}>
        <h2 id="category-search-title" style={{ fontSize: 17 }}>
          카테고리 찾기
        </h2>
        <span className="panel-note">GenRank.com 한국 인덱스의 전체 카테고리에서 검색합니다</span>
      </div>
      <form className="search-row" onSubmit={onSubmit} role="search">
        <input
          className="input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="예: 협업툴, POS, 이커머스, 회계, 헬프데스크"
          aria-label="카테고리 검색어"
          maxLength={100}
          enterKeyHint="search"
        />
        <button className="btn btn-primary" type="submit" disabled={status === 'loading'}>
          {status === 'loading' ? '검색 중…' : '검색'}
        </button>
      </form>

      {message && <p className="search-state">{message}</p>}

      {status === 'error' && error && (
        <div className="search-state" role="alert">
          <p>
            <span className="status-code is-missing">{error.code}</span> {error.message}
          </p>
          {error.code === 'API_KEY_MISSING' ? (
            <p style={{ marginTop: 6 }}>
              서버에 <span className="inline-code">GENRANK_API_KEY</span>가 설정되면 검색이 동작합니다. 아래
              &lsquo;바로 시작하기&rsquo; 목록은 키 없이도 열립니다.
            </p>
          ) : null}
        </div>
      )}

      {status === 'done' && (
        <div className="search-results" aria-live="polite">
          {results.length === 0 ? (
            <p className="search-state">
              &lsquo;{query.trim()}&rsquo;에 해당하는 카테고리를 찾지 못했습니다. 다른 단어로 검색하거나 아래 목록에서
              골라 주세요.
            </p>
          ) : (
            <>
              <p className="search-state" style={{ paddingBottom: 4 }}>
                {total}개 중 {results.length}개 표시
              </p>
              {results.map((cat) => (
                <Link key={cat.key} href={`/c/${cat.key}`} className="search-result">
                  <span>
                    <span className="name">{cat.name_ko ?? cat.name_en}</span>
                    <span className="path" style={{ marginLeft: 10 }}>
                      {cat.key}
                    </span>
                  </span>
                  <span className="meta">
                    {typeof cat.questions === 'number' ? `질문 ${cat.questions}개` : ''}
                    {typeof cat.questions === 'number' && typeof cat.brands === 'number' ? ' · ' : ''}
                    {typeof cat.brands === 'number' ? `브랜드 ${cat.brands.toLocaleString('en-US')}곳` : ''}
                  </span>
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </section>
  );
}
