'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import { CategoryInsightCards } from '@/components/CategoryInsightCards';
import { buildChecklistCsv, buildEvaluationCsv } from '@/components/builder/csvExports';
import { DocumentView } from '@/components/builder/DocumentView';
import { EvaluationPanel } from '@/components/builder/EvaluationPanel';
import { RequirementsPanel } from '@/components/builder/RequirementsPanel';
import { ShortlistPanel } from '@/components/builder/ShortlistPanel';
import { safeFileName } from '@/lib/csv';
import { formatInt, formatNumber, formatWeek } from '@/lib/format';
import {
  DEFAULT_WEIGHTS,
  SHORTLIST_MAX,
  SHORTLIST_MIN,
  type DimensionId,
  type RequirementSeed,
} from '@/lib/presets';
import {
  createDefaultState,
  emptyCandidateState,
  evaluateShortlist,
  normalizeWeights,
  reconcileState,
  sortEvaluations,
  type BuilderState,
  type CandidateState,
} from '@/lib/scoring';
import type { CategoryInsight } from '@/lib/insights';
import type { CategoryQuestion, RankingRow } from '@/lib/types';
import { genrankCategoryUrl } from '@/lib/urls';

export interface BuilderProps {
  categoryKey: string;
  categoryName: string;
  categoryNameEn: string;
  weekStart: string;
  previousWeek: string;
  methodologyVersion: string;
  totalBrands: number;
  rows: RankingRow[];
  questions: CategoryQuestion[];
  seedRequirements: RequirementSeed[];
  initialAdd?: string;
  initialCandidates?: string[];
  insight?: CategoryInsight | null;
}

type TabId = 'shortlist' | 'requirements' | 'evaluation' | 'document';

const TABS: { id: TabId; index: string; label: string }[] = [
  { id: 'shortlist', index: '01', label: '후보 선택' },
  { id: 'requirements', index: '02', label: '요구조건·가중치' },
  { id: 'evaluation', index: '03', label: '비교 평가표' },
  { id: 'document', index: '04', label: 'RFP 문서' },
];

function isBuilderState(value: unknown): value is BuilderState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<BuilderState>;
  return v.version === 1 && Array.isArray(v.selectedIds) && typeof v.weights === 'object' && v.weights !== null;
}

export function Builder(props: BuilderProps) {
  const {
    categoryKey,
    categoryName,
    categoryNameEn,
    weekStart,
    previousWeek,
    methodologyVersion,
    totalBrands,
    rows,
    questions,
    seedRequirements,
    initialAdd,
    initialCandidates,
    insight,
  } = props;

  const storageKey = `genrank-rfp-builder:v1:${categoryKey}`;
  const picks = useMemo(
    () => ({ addId: initialAdd, candidateIds: initialCandidates }),
    [initialAdd, initialCandidates],
  );

  const [state, setState] = useState<BuilderState>(() =>
    createDefaultState(rows, seedRequirements, weekStart, picks),
  );
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<TabId>('shortlist');
  const [notice, setNotice] = useState<string | null>(null);
  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  const [shareState, setShareState] = useState<'idle' | 'copied' | 'error'>('idle');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const didLoad = useRef(false);

  // Weekly change badge: count this week's rank moves across the visible top rows.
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

  // 1) Load saved inputs from this browser once, reconciled with the current week's rankings.
  useEffect(() => {
    if (didLoad.current) return;
    didLoad.current = true;

    let nextNotice: string | null = null;
    let parsedState: BuilderState | null = null;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isBuilderState(parsed)) {
          parsedState = parsed;
          const reconciled = reconcileState(parsed, rows, seedRequirements, weekStart, picks);
          setState(reconciled);
          if (parsed.weekStart && parsed.weekStart !== weekStart) {
            nextNotice = `이전 주차(${parsed.weekStart})에 저장한 입력값을 불러왔습니다. GenRank 순위·점수는 최신 주차(${weekStart}) 기준으로 갱신했습니다.`;
          }
        }
      }
    } catch {
      // Ignore broken storage; start from defaults.
    }

    if (picks.addId) {
      const added = rows.find((r) => r.id === picks.addId);
      if (!added) {
        nextNotice = `추가할 브랜드를 이번 주 순위 상위 ${rows.length}곳에서 찾지 못해 숏리스트에 넣지 않았습니다.`;
      } else if (parsedState) {
        const validSaved = parsedState.selectedIds.filter((id) => rows.some((r) => r.id === id));
        if (validSaved.includes(added.id)) {
          nextNotice = `${added.name} 브랜드는 이미 숏리스트에 포함되어 있습니다.`;
        } else if (validSaved.length >= SHORTLIST_MAX) {
          nextNotice = `숏리스트가 ${SHORTLIST_MAX}곳으로 가득 차 마지막 후보를 ${added.name} 브랜드로 교체했습니다.`;
        } else {
          nextNotice = `${added.name} 브랜드를 숏리스트에 반영했습니다.`;
        }
      } else {
        nextNotice = `${added.name} 브랜드를 숏리스트에 반영했습니다.`;
      }
    }
    if (nextNotice) setNotice(nextNotice);
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2) Persist inputs locally — nothing is sent to a server.
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Storage may be full or blocked (private mode); the app keeps working in memory.
    }
  }, [state, hydrated, storageKey]);

  const evaluations = useMemo(() => evaluateShortlist(state, rows), [state, rows]);
  const normalizedWeights = useMemo(() => normalizeWeights(state.weights), [state.weights]);

  const leader = useMemo(() => {
    return sortEvaluations(evaluations).find((e) => e.total !== null) ?? null;
  }, [evaluations]);

  const includedRequirements = state.requirements.filter((r) => r.included);
  const weightSum = (Object.keys(DEFAULT_WEIGHTS) as DimensionId[]).reduce(
    (sum, id) => sum + Math.max(0, state.weights[id] ?? 0),
    0,
  );

  function update(mutator: (prev: BuilderState) => BuilderState) {
    setState((prev) => ({ ...mutator(prev), updatedAt: new Date().toISOString() }));
  }

  function toggleCandidate(id: string) {
    if (state.selectedIds.includes(id)) {
      setLimitMessage(null);
      update((prev) => ({ ...prev, selectedIds: prev.selectedIds.filter((x) => x !== id) }));
      return;
    }
    if (state.selectedIds.length >= SHORTLIST_MAX) {
      setLimitMessage(`숏리스트는 최대 ${SHORTLIST_MAX}곳까지 선택할 수 있습니다. 다른 후보를 빼고 추가해 주세요.`);
      return;
    }
    setLimitMessage(null);
    update((prev) => ({
      ...prev,
      selectedIds: [...prev.selectedIds, id],
      candidates: { ...prev.candidates, [id]: prev.candidates[id] ?? emptyCandidateState() },
    }));
  }

  function updateCandidate(id: string, updater: (c: CandidateState) => CandidateState) {
    update((prev) => ({
      ...prev,
      candidates: {
        ...prev.candidates,
        [id]: updater(prev.candidates[id] ?? emptyCandidateState()),
      },
    }));
  }

  function resetAll() {
    if (!window.confirm('입력한 예산·기능 확인·평가 내용을 모두 지우고 기본 숏리스트로 되돌릴까요?')) return;
    setState(createDefaultState(rows, seedRequirements, weekStart));
    setNotice(null);
    setLimitMessage(null);
    setTab('shortlist');
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }

  async function copyShareLink() {
    const ids = state.selectedIds;
    const query = ids.length > 0 ? `?candidates=${ids.map((id) => encodeURIComponent(id)).join(',')}` : '';
    const url = `${window.location.origin}/c/${encodeURIComponent(categoryKey)}${query}`;
    setShareUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      setShareState('copied');
      window.setTimeout(() => setShareState('idle'), 4000);
    } catch {
      setShareState('error');
    }
  }

  function downloadCsv(filename: string, csv: string) {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  const csvContext = {
    categoryKey,
    categoryName,
    weekStart,
    methodologyVersion,
    state,
    evaluations,
    normalizedWeights,
  };

  function exportEvaluationCsv() {
    downloadCsv(
      `genrank-evaluation-${safeFileName(categoryKey)}-${weekStart}.csv`,
      buildEvaluationCsv(csvContext),
    );
  }

  function exportChecklistCsv() {
    downloadCsv(
      `genrank-rfp-checklist-${safeFileName(categoryKey)}-${weekStart}.csv`,
      buildChecklistCsv(csvContext),
    );
  }

  return (
    <div>
      <div className="no-print">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/">카테고리</Link>
          <span className="sep">/</span>
          <span>{categoryName}</span>
        </nav>
        <div className="page-title-row">
          <div>
            <p className="eyebrow">숏리스트 &amp; RFP 빌더</p>
            <h1>{categoryName}</h1>
            <div className="page-meta">
              <span>GenRank.com 한국 인덱스</span>
              <span>{formatWeek(weekStart)}</span>
              <span>방법론 v{methodologyVersion}</span>
              <span>순위 브랜드 {formatInt(totalBrands)}곳 중 상위 {rows.length}곳 표시</span>
              <span>이전 주차 {previousWeek}</span>
              <span className="meta-change">
                전주 대비{' '}
                <strong className="delta-up">▲{weekChange.up + weekChange.fresh}</strong>{' '}
                <strong className="delta-down">▼{weekChange.down}</strong>{' '}
                <span className="faint">변동 없음 {weekChange.flat}</span>
              </span>
            </div>
          </div>
          <div className="title-actions">
            <a
              className="source-chip"
              href={genrankCategoryUrl(categoryKey)}
              target="_blank"
              rel="noopener noreferrer"
            >
              GenRank 원문 순위 ↗ (Source: GenRank.com)
            </a>
            <button type="button" className="btn btn-sm" onClick={copyShareLink}>
              {shareState === 'copied' ? '링크 복사됨 ✓' : '공유 링크 복사'}
            </button>
          </div>
        </div>

        {shareState === 'copied' ? (
          <p className="notice-line no-print" role="status">
            <span>이 숏리스트({state.selectedIds.length}곳)를 그대로 여는 공유 링크를 복사했습니다.</span>
          </p>
        ) : null}
        {shareState === 'error' && shareUrl ? (
          <p className="warn-line no-print" role="status">
            <span>
              클립보드에 접근하지 못했습니다. 아래 주소를 직접 복사해 주세요:{' '}
              <span className="inline-code">{shareUrl}</span>
            </span>
          </p>
        ) : null}

        {insight ? <CategoryInsightCards insight={insight} rows={rows} /> : null}

        {notice ? (
          <div className="notice-line" role="status">
            <span>{notice}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNotice(null)}>
              닫기
            </button>
          </div>
        ) : null}

        <div className="steps" role="tablist" aria-label="빌더 단계">
          {TABS.map((t) => {
            const selected = tab === t.id;
            const count =
              t.id === 'shortlist'
                ? `${state.selectedIds.length}/${SHORTLIST_MAX}`
                : t.id === 'requirements'
                  ? `${includedRequirements.length}항목`
                  : t.id === 'evaluation'
                    ? leader
                      ? `1위 ${leader.row.name}`
                      : null
                    : null;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={selected}
                aria-controls={`panel-${t.id}`}
                className="step-tab"
                onClick={() => setTab(t.id)}
              >
                <span className="step-index">{t.index}</span>
                <span>{t.label}</span>
                {count ? <span className="step-count">{count}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="builder-body" id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab !== 'document' ? (
          <div className="summary-strip no-print" style={{ marginBottom: 18 }}>
            <span>
              숏리스트 <strong>{state.selectedIds.length}곳</strong> · 필수 항목{' '}
              <strong>{includedRequirements.length}개</strong> · 가중치 합계{' '}
              <strong>{formatNumber(weightSum, 0)}</strong>
            </span>
            {leader ? (
              <span>
                현재 종합 1위 <strong>{leader.row.name}</strong>{' '}
                <span className="num">{formatNumber(leader.total as number, 1)}점</span>{' '}
                <span className="faint">(GenRank {leader.row.rank}위)</span>
              </span>
            ) : (
              <span className="faint">예산·견적가·기능 확인을 입력하면 종합점수가 계산됩니다.</span>
            )}
          </div>
        ) : null}

        {tab === 'shortlist' ? (
          <ShortlistPanel
            rows={rows}
            selectedIds={state.selectedIds}
            limitMessage={limitMessage}
            onToggle={toggleCandidate}
            onNext={() => setTab('requirements')}
          />
        ) : null}

        {tab === 'requirements' ? (
          <RequirementsPanel
            state={state}
            normalizedWeights={normalizedWeights}
            onUpdate={update}
            onResetWeights={() =>
              update((prev) => ({ ...prev, weights: { ...DEFAULT_WEIGHTS } }))
            }
            onNext={() => setTab('evaluation')}
          />
        ) : null}

        {tab === 'evaluation' ? (
          <EvaluationPanel
            state={state}
            evaluations={evaluations}
            weekStart={weekStart}
            onCandidate={updateCandidate}
            onGoShortlist={() => setTab('shortlist')}
            onOpenDocument={() => setTab('document')}
            onExportEvaluationCsv={exportEvaluationCsv}
            onExportChecklistCsv={exportChecklistCsv}
          />
        ) : null}

        {tab === 'document' ? (
          <DocumentView
            categoryKey={categoryKey}
            categoryName={categoryName}
            categoryNameEn={categoryNameEn}
            weekStart={weekStart}
            methodologyVersion={methodologyVersion}
            totalBrands={totalBrands}
            rankedCount={rows.length}
            state={state}
            evaluations={evaluations}
            normalizedWeights={normalizedWeights}
            questions={questions}
            onBackToEvaluation={() => setTab('evaluation')}
            onExportEvaluationCsv={exportEvaluationCsv}
            onExportChecklistCsv={exportChecklistCsv}
          />
        ) : null}
      </div>

      <div className="no-print" style={{ marginTop: 22, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={resetAll}>
          입력값 초기화
        </button>
        <span className="hint">
          입력값은 이 브라우저(localStorage)에만 저장되며 서버로 보내지 않습니다. 후보가{' '}
          {SHORTLIST_MIN}곳 미만이면 비교표가 불완전합니다.
        </span>
      </div>
    </div>
  );
}
