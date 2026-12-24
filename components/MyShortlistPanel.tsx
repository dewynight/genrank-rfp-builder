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
      budgetMonthly: typeof v.budgetMonthly === 'number' && Number.isFinite(v.budgetMonthly) ? v.budgetMonthly : null,
    };
  } catch {
    return null;
  }
}

/**
 * Home page revisit panel: reads the browser's saved builder states (localStorage only,
 * nothing sent to the server) and compares each saved shortlist's candidates with the
 * current week's GenRank.com rankings via our cached API proxy.
 */
export function MyShortlistPanel({ currentWeek }: Props) {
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
    <div className="panel" aria-labelledby="my-shortlist-title">
      <div className="panel-head">
        <div>
          <h3 id="my-shortlist-title">내 저장 숏리스트 · 최근 RFP</h3>
          <p className="panel-note">이 브라우저에만 저장된 작업을 그대로 이어서 엽니다 · 서버 전송 없음</p>
          <p className="panel-note" style={{ marginTop: 4 }}>
            매주 일요일 GenRank.com 측정이 끝나면 저장한 숏리스트의 후보 순위 변동을 자동 비교합니다.
            {currentWeek ? ` 지금은 ${currentWeek} 주차 기준입니다.` : ''}
          </p>
        </div>
        {hydrated && entries.length > 0 ? (
          <span className="tag tag-accent">
            {entries.length}개 숏리스트 · 후보 {totalCandidates}곳
          </span>
        ) : null}
      </div>

      {!hydrated ? (
        <p className="panel-note">이 브라우저에 저장된 숏리스트를 확인하는 중…</p>
      ) : entries.length === 0 ? (
        <div className="empty-shortlist">
          <p>
            아직 저장한 숏리스트가 없습니다. 카테고리를 열어 후보를 고르면 이 브라우저에 자동으로 저장됩니다.
          </p>
          <p className="panel-note" style={{ marginTop: 8 }}>
            카테고리를 열어 후보를 고르면 저장한 숏리스트의 후보 순위가 매주 새 주차와 자동으로 비교됩니다.
          </p>
          <Link className="btn btn-sm" href="/#categories" style={{ marginTop: 12 }}>
            카테고리 고르기 ↓
          </Link>
        </div>
      ) : (
        <ul className="saved-list">
          {entries.map((entry) => {
            const name = CATEGORY_NAMES.get(entry.key) ?? entry.key;
            const data = live[entry.key];
            const byId = data ? new Map(data.rows.map((r) => [r.id, r])) : null;
            const weekMoved =
              data && entry.weekStart && data.weekStart && entry.weekStart !== data.weekStart;
            return (
              <li key={entry.key} className="saved-item">
                <div className="saved-head">
                  <Link href={`/c/${entry.key}`} className="saved-name">
                    {name}
                  </Link>
                  <span className="tag">
                    후보 {entry.selectedIds.length}곳
                  </span>
                  <Link href={`/c/${entry.key}`} className="icon-link saved-resume">
                    이어서 작업 →
                  </Link>
                </div>
                <p className="saved-meta">
                  마지막 평가 시각 {entry.updatedAt ? formatDateTimeKst(entry.updatedAt) : '—'}
                  {entry.weekStart ? ` · 저장 주차 ${entry.weekStart}` : ''}
                  {entry.org ? ` · RFP 초안 ${entry.org}` : ''}
                  {entry.dueDate ? ` (마감 ${entry.dueDate})` : ''}
                  {entry.budgetMonthly !== null ? ` · 월 예산 ${formatManwon(entry.budgetMonthly)}` : ''}
                </p>

                {data ? (
                  <>
                    <p className="saved-week">
                      {weekMoved ? (
                        <span className="tag tag-warn">
                          저장 주차 {entry.weekStart} → 최신 {data.weekStart}
                        </span>
                      ) : (
                        <span className="tag tag-accent">최신 주차 {data.weekStart}와 같음</span>
                      )}{' '}
                      <span className="faint">전주 {data.previousWeek} 대비 순위 변동</span>
                    </p>
                    <ul className="saved-candidates">
                      {entry.selectedIds.map((id) => {
                        const row = byId?.get(id);
                        if (!row) {
                          return (
                            <li key={id}>
                              <span className="muted">이번 주 상위 50곳 밖 후보</span>
                            </li>
                          );
                        }
                        const delta = rankDelta(row.rank, row.previous_rank);
                        return (
                          <li key={id}>
                            <Link href={`/b/${row.id}`} style={{ fontWeight: 600, textDecoration: 'none' }}>
                              {row.name}
                            </Link>{' '}
                            <span className="num">
                              GenRank {row.rank}위 · {formatScore(row.score)}점
                            </span>{' '}
                            <span className={`delta-${delta.direction}`}>{delta.text}</span>{' '}
                            <a
                              href={genrankCategoryUrl(entry.key)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-source"
                            >
                              원문 순위 ↗
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                ) : (
                  <p className="saved-meta faint">
                    최신 순위를 불러오는 중… 저장한 후보 {entry.selectedIds.length}곳은 카테고리를 열면 그대로 복원됩니다.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="insight-basis">
        저장 내용은 이 브라우저의 <span className="mono">localStorage</span>에만 있고 서버로 보내지 않습니다. 순위
        비교는 GenRank.com API v2 이번 주 순위 응답(Source: GenRank.com) 기준이며, 저장 주차와 최신 주차가 다르면
        주차 차이를 함께 표시합니다.
      </p>
    </div>
  );
}
