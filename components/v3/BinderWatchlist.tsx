'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { formatDateTimeKst, formatManwon, formatScore, rankDelta } from '@/lib/format';
import { CURATED_CATEGORIES } from '@/lib/presets';
import type { CategoryRankingsResponse, RankingRow } from '@/lib/types';
import { genrankCategoryUrl } from '@/lib/urls';

interface Props {
  /** Latest completed national week from SSR; null when unknown. */
  currentWeek: string | null;
}

const STORAGE_PREFIX = 'genrank-rfp-builder:v1:';
const MAX_ROWS_TO_RESOLVE = 4;

interface SavedEntry {
  key: string;
  weekStart: string;
  selectedIds: string[];
  updatedAt: string;
  org: string;
  dueDate: string;
  budgetMonthly: number | null;
}

interface LiveRankings {
  weekStart: string;
  previousWeek: string;
  rows: RankingRow[];
}

const CATEGORY_NAMES = new Map(CURATED_CATEGORIES.map((c) => [c.key, c.name]));

function parseEntry(key: string, raw: string): SavedEntry | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const v = parsed as Record<string, unknown>;
    if (v.version !== 1) return null;
    if (!Array.isArray(v.selectedIds) || typeof v.weights !== 'object' || v.weights === null) return null;
    const selectedIds = v.selectedIds.filter((id): id is string => typeof id === 'string').slice(0, 5);
    const buyer = (v.buyer && typeof v.buyer === 'object' ? v.buyer : {}) as Record<string, unknown>;
    return {
      key,
      weekStart: typeof v.weekStart === 'string' ? v.weekStart : '',
      selectedIds,
      updatedAt: typeof v.updatedAt === 'string' ? v.updatedAt : '',
      org: typeof buyer.org === 'string' ? buyer.org : '',
      dueDate: typeof buyer.dueDate === 'string' ? buyer.dueDate : '',
      budgetMonthly:
        typeof v.budgetMonthly === 'number' && Number.isFinite(v.budgetMonthly) ? v.budgetMonthly : null,
    };
  } catch {
    return null;
  }
}

/**
 * "내 문서함" — binder-style watchlist of the shortlists saved in this browser's
 * localStorage (nothing sent to the server). Each saved RFP is compared against the
 * latest GenRank.com week through our cached API proxy and shows rank movement.
 */
export function BinderWatchlist({ currentWeek }: Props) {
  const [hydrated, setHydrated] = useState(false);
  const [entries, setEntries] = useState<SavedEntry[]>([]);
  const [live, setLive] = useState<Record<string, LiveRankings>>({});

  useEffect(() => {
    const found: SavedEntry[] = [];
    try {
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const storageKey = window.localStorage.key(i);
        if (!storageKey || !storageKey.startsWith(STORAGE_PREFIX)) continue;
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) continue;
        const entry = parseEntry(storageKey.slice(STORAGE_PREFIX.length), raw);
        if (entry) found.push(entry);
      }
    } catch {
      // Storage may be blocked (private mode); show the empty state.
    }
    found.sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : b.updatedAt < a.updatedAt ? -1 : 0));
    setEntries(found);
    setHydrated(true);
  }, []);

  const resolveKeys = useMemo(
    () => entries.slice(0, MAX_ROWS_TO_RESOLVE).map((e) => e.key),
    [entries],
  );

  useEffect(() => {
    if (resolveKeys.length === 0) return;
    let cancelled = false;
    const controllers: AbortController[] = [];

    (async () => {
      for (const key of resolveKeys) {
        const controller = new AbortController();
        controllers.push(controller);
        try {
          const res = await fetch(
            `/api/genrank/rankings?key=${encodeURIComponent(key)}&language=ko&limit=50`,
            { headers: { Accept: 'application/json' }, signal: controller.signal },
          );
          if (!res.ok) continue;
          const data = (await res.json()) as CategoryRankingsResponse;
          if (cancelled) return;
          setLive((prev) => ({
            ...prev,
            [key]: {
              weekStart: data.week_start,
              previousWeek: data.previous_week,
              rows: data.rankings ?? [],
            },
          }));
        } catch {
          // A failed lookup keeps the saved count and link; nothing else breaks.
        }
      }
    })();

    return () => {
      cancelled = true;
      controllers.forEach((c) => c.abort());
    };
  }, [resolveKeys]);

  const totalCandidates = entries.reduce((sum, e) => sum + e.selectedIds.length, 0);

  return (
    <aside className="ed-binder" id="watchlist" aria-labelledby="watchlist-title">
      <header className="ed-binder-head">
        <p className="ed-kicker">내 문서함 · WATCHLIST</p>
        <h3 id="watchlist-title">저장한 숏리스트, 매주 다시 대조합니다</h3>
        <p className="ed-binder-desc">
          이 브라우저(localStorage)에만 저장된 RFP 초안입니다. GenRank.com은 매주 일요일 새 주차를 측정하므로,
          저장한 후보의 순위가 바뀌면 여기서 바로 확인할 수 있습니다.
          {currentWeek ? ` 지금은 ${currentWeek} 주차 기준입니다.` : ''}
        </p>
      </header>

      {!hydrated ? (
        <p className="ed-binder-empty">이 브라우저에 저장된 숏리스트를 확인하는 중…</p>
      ) : entries.length === 0 ? (
        <div className="ed-binder-emptybox">
          <p className="ed-binder-empty">
            아직 저장한 RFP 초안이 없습니다. 카테고리에서 후보를 고르면 이 브라우저에 자동으로 저장되고, 다음
            주차가 나오면 순위 변동을 여기서 대조해 드립니다.
          </p>
          <Link className="ed-open" href="/#categories">
            카테고리 인덱스로 ↓
          </Link>
        </div>
      ) : (
        <>
          <p className="ed-binder-count num">
            {entries.length}개 숏리스트 · 후보 {totalCandidates}곳
          </p>
          <ul className="ed-binder-list">
            {entries.map((entry) => {
              const name = CATEGORY_NAMES.get(entry.key) ?? entry.key;
              const data = live[entry.key];
              const byId = data ? new Map(data.rows.map((r) => [r.id, r])) : null;
              const weekMoved =
                data && entry.weekStart && data.weekStart && entry.weekStart !== data.weekStart;
              return (
                <li key={entry.key} className="ed-binder-item">
                  <div className="ed-binder-item-top">
                    <Link href={`/c/${entry.key}`} className="ed-binder-cat">
                      {name}
                    </Link>
                    {data ? (
                      weekMoved ? (
                        <span className="ed-badge ed-badge-warn">
                          저장 {entry.weekStart} → 최신 {data.weekStart}
                        </span>
                      ) : (
                        <span className="ed-badge">최신 주차 {data.weekStart}</span>
                      )
                    ) : (
                      <span className="ed-badge">후보 {entry.selectedIds.length}곳</span>
                    )}
                  </div>
                  <p className="ed-binder-meta">
                    후보 {entry.selectedIds.length}곳
                    {entry.updatedAt ? ` · 마지막 평가 ${formatDateTimeKst(entry.updatedAt)}` : ''}
                    {entry.org ? ` · RFP 초안 ${entry.org}` : ''}
                    {entry.dueDate ? ` (마감 ${entry.dueDate})` : ''}
                    {entry.budgetMonthly !== null ? ` · 월 예산 ${formatManwon(entry.budgetMonthly)}` : ''}
                  </p>

                  {data ? (
                    <ul className="ed-binder-cands">
                      {entry.selectedIds.map((id) => {
                        const row = byId?.get(id);
                        if (!row) {
                          return (
                            <li key={id} className="ed-binder-cand">
                              <span className="faint">이번 주 상위 50곳 밖 후보</span>
                            </li>
                          );
                        }
                        const delta = rankDelta(row.rank, row.previous_rank);
                        return (
                          <li key={id} className="ed-binder-cand">
                            <Link href={`/b/${row.id}`} className="ed-binder-brand">
                              {row.name}
                            </Link>
                            <span className="num ed-binder-rank">
                              {row.rank}위 · {formatScore(row.score)}점
                            </span>
                            <span className={`num delta-${delta.direction}`}>{delta.text}</span>
                            <a
                              href={genrankCategoryUrl(entry.key)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ed-inline-src"
                            >
                              원문 순위 ↗
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="ed-binder-meta faint">
                      최신 순위를 불러오는 중… 저장한 후보 {entry.selectedIds.length}곳은 카테고리를 열면 그대로
                      복원됩니다.
                    </p>
                  )}

                  <Link href={`/c/${entry.key}`} className="ed-open ed-binder-resume">
                    이어서 작업 →
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <p className="ed-binder-note">
        저장 내용은 이 브라우저의 <span className="mono">localStorage</span>에만 있고 서버로 보내지 않습니다. 순위
        비교는 GenRank.com API v2 이번 주 순위 응답(Source: GenRank.com) 기준이며, 저장 주차와 최신 주차가
        다르면 주차 차이를 함께 표시합니다.
      </p>
    </aside>
  );
}
