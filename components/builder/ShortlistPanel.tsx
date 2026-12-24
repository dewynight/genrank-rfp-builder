'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { formatScore, rankDelta } from '@/lib/format';
import { SHORTLIST_DEFAULT, SHORTLIST_MAX, SHORTLIST_MIN } from '@/lib/presets';
import type { RankingRow } from '@/lib/types';
import { genrankEntityUrl } from '@/lib/urls';

interface Props {
  rows: RankingRow[];
  selectedIds: string[];
  limitMessage: string | null;
  onToggle: (id: string) => void;
  onNext: () => void;
}

export function ShortlistPanel({ rows, selectedIds, limitMessage, onToggle, onNext }: Props) {
  const [filter, setFilter] = useState('');
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  const selectedRows = selectedIds.map((id) => byId.get(id)).filter((r): r is RankingRow => Boolean(r));

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) => r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q),
    );
  }, [rows, filter]);

  const weekChange = useMemo(() => {
    let up = 0;
    let down = 0;
    let flat = 0;
    let fresh = 0;
    for (const r of rows) {
      if (r.previous_rank === null || r.previous_rank === undefined) fresh += 1;
      else if (r.previous_rank > r.rank) up += 1;
      else if (r.previous_rank < r.rank) down += 1;
      else flat += 1;
    }
    return { up, down, flat, fresh };
  }, [rows]);

  return (
    <div className="builder-stack">
      <section className="panel" aria-labelledby="shortlist-title">
        <div className="panel-head">
          <div>
            <h3 id="shortlist-title">GenRank.com 주간 순위에서 후보 선택</h3>
            <p className="panel-note">
              이번 주 한국 인덱스 상위 {rows.length}곳 중 {SHORTLIST_MIN}~{SHORTLIST_MAX}곳을 고릅니다. 기본으로 상위{' '}
              {SHORTLIST_DEFAULT}곳이 선택되어 있습니다.
            </p>
          </div>
          <span className="tag tag-accent">
            {selectedIds.length} / {SHORTLIST_MAX} 선택
          </span>
        </div>

        <div className="mover-summary" aria-label="주차별 순위 변동 배지">
          <span className="tag">전주 대비 변동 배지</span>
          <span className="mover-chip">
            <span className="delta-up">▲ 상승 {weekChange.up + weekChange.fresh}</span>{' '}
            <span className="delta-down">▼ 하락 {weekChange.down}</span>{' '}
            <span className="delta-flat">변동 없음 {weekChange.flat}</span>
            {weekChange.up + weekChange.down + weekChange.fresh === 0 ? (
              <span className="faint"> · 이번 주 변동 없음(안정적)</span>
            ) : null}
          </span>
        </div>

        {selectedRows.length > 0 ? (
          <div className="selected-list" aria-label="선택된 후보">
            {selectedRows.map((row) => (
              <span className="selected-chip" key={row.id}>
                {row.rank}위 {row.name}
                <button
                  type="button"
                  aria-label={`${row.name} 숏리스트에서 제외`}
                  onClick={() => onToggle(row.id)}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : null}

        {selectedIds.length < SHORTLIST_MIN ? (
          <p className="warn-line" role="status">
            후보를 {SHORTLIST_MIN}곳 이상 선택해야 비교 평가표가 완성됩니다. 현재 {selectedIds.length}곳.
          </p>
        ) : null}
        {limitMessage ? (
          <p className="warn-line" role="status">
            {limitMessage}
          </p>
        ) : null}

        <div className="filter-row" style={{ marginTop: 16 }}>
          <input
            className="input input-sm"
            type="search"
            placeholder="상위 50곳 안에서 브랜드 이름 검색"
            aria-label="브랜드 이름 필터"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <span className="hint">
            {filter.trim() ? `조건에 맞는 후보 ${filtered.length}곳` : `전체 ${rows.length}곳`}
          </span>
        </div>

        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th className="checkbox-cell">
                  <span className="sr-only">선택</span>
                </th>
                <th>순위</th>
                <th>브랜드</th>
                <th className="num">GenRank 점수</th>
                <th className="num">전주 대비</th>
                <th>GenRank.com</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    &lsquo;{filter.trim()}&rsquo;와 일치하는 브랜드가 상위 {rows.length}곳 안에 없습니다.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const checked = selectedIds.includes(row.id);
                  const delta = rankDelta(row.rank, row.previous_rank);
                  return (
                    <tr
                      key={row.id}
                      className={checked ? 'row-selected' : undefined}
                      onClick={() => onToggle(row.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td className="checkbox-cell" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="check"
                          checked={checked}
                          onChange={() => onToggle(row.id)}
                          aria-label={`${row.name} 숏리스트 ${checked ? '제외' : '추가'}`}
                        />
                      </td>
                      <td>
                        <span className="mono">{row.rank}</span>
                      </td>
                      <td>
                        <Link
                          href={`/b/${row.id}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{ fontWeight: 600, textDecoration: 'none' }}
                        >
                          {row.name}
                        </Link>
                        <span className="cell-sub">실사 프로필 · {row.slug}</span>
                      </td>
                      <td className="num">{formatScore(row.score)}</td>
                      <td className="num">
                        <span className={`delta-${delta.direction}`}>{delta.text}</span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <a
                          className="icon-link"
                          href={genrankEntityUrl(row.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          GenRank 리포트 ↗
                        </a>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p className="disclaimer">
          순위·점수·전주 대비 변동은 GenRank.com 한국 인덱스 이번 주 에디션 값입니다(Source: GenRank.com). 브랜드
          이름을 누르면 4주 추이, 함께 언급된 브랜드, 인용 출처, AI 크롤러 정책을 볼 수 있습니다. 점수는 같은
          카테고리·같은 주차 안에서만 비교하세요.
        </p>
      </section>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-primary" onClick={onNext}>
          다음: 요구조건·가중치 입력
        </button>
      </div>
    </div>
  );
}
