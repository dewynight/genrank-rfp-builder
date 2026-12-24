'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import {
  buildFlipDiagnosis,
  flipBadgeText,
  flipBlindSpotLine,
  flipShareLine,
  flipShockLine,
  type FlipRow,
} from '@/lib/flip';
import { formatNumber, formatScore, rankDelta } from '@/lib/format';
import {
  STUDIO_DEFAULTS,
  STUDIO_LIMITS,
  STUDIO_SHORTLIST_MAX,
  STUDIO_SHORTLIST_MIN,
  STUDIO_TAB_CODE,
  buildStudioQuestions,
  perSeatBudgetManwon,
  scoreStudioCandidates,
  sortStudioScores,
  type StudioCategoryData,
} from '@/lib/studio';
import {
  buildFlipOgUrl,
  buildStudioShareQuery,
  type StudioShareState,
} from '@/lib/studio-params';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from '@/lib/urls';

interface Props {
  categories: StudioCategoryData[];
  /** YYYY-MM-DD (KST), computed on the server so SSR and hydration match. */
  today: string;
  /** Validated share-link state (URL params) so SSR renders the exact shared card. */
  initialState?: StudioShareState | null;
}

function manwon(value: number): string {
  return `${formatNumber(value, 0)}만원`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to execCommand
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function FlipBadge({ flip, weightedRank }: { flip: FlipRow; weightedRank: number }) {
  return (
    <span
      key={`fb-${flip.row.id}-${weightedRank}`}
      className={`ed-flipbadge flip-${flip.direction}`}
      title={`GenRank ${flip.row.rank}위 → 예시 ${weightedRank}위`}
    >
      {flipBadgeText(flip)}
    </span>
  );
}

/**
 * v4 Rank-Flip workbench (editorial split-pane).
 *
 * Left: headline, live "역전 진단(Rank-Flip)" verdict, category tabs, budget / seats /
 * weighting-focus sliders, candidate toggles, and a one-click share card.
 * Right: a live A4 "paper" RFP that is re-typeset on every change. Flipped rows carry an
 * emerald (up) or vermilion (down) badge that pops when the order changes.
 *
 * Every vendor number comes from GenRank.com API v2 rows passed in from the server; the
 * weighted order is a labelled sample evaluation, not GenRank's official ranking.
 */
export function RfpStudio({ categories, today, initialState }: Props) {
  const initialKey =
    initialState && categories.some((c) => c.key === initialState.categoryKey)
      ? initialState.categoryKey
      : categories[0]?.key ?? '';
  const [activeKey, setActiveKey] = useState(initialKey);
  const [budget, setBudget] = useState<number>(initialState?.budget ?? STUDIO_DEFAULTS.budget);
  const [seats, setSeats] = useState<number>(initialState?.seats ?? STUDIO_DEFAULTS.seats);
  const [focus, setFocus] = useState<number>(initialState?.focus ?? STUDIO_DEFAULTS.focus);
  const [picked, setPicked] = useState<Record<string, string[]>>(() => {
    const initial: Record<string, string[]> = {};
    for (const category of categories) {
      initial[category.key] = category.rows.slice(0, STUDIO_SHORTLIST_MAX).map((r) => r.id);
    }
    if (initialState && initialState.picks.length >= STUDIO_SHORTLIST_MIN) {
      const valid = new Set(
        (categories.find((c) => c.key === initialState.categoryKey)?.rows ?? []).map((r) => r.id),
      );
      const picks = initialState.picks.filter((id) => valid.has(id)).slice(0, STUDIO_SHORTLIST_MAX);
      if (picks.length >= STUDIO_SHORTLIST_MIN) initial[initialState.categoryKey] = picks;
    }
    return initial;
  });

  const [shareOpen, setShareOpen] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'link' | 'line' | 'error'>('idle');
  const [origin, setOrigin] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  // Keep the address bar in sync so "copy URL" always restores the exact card.
  const activeCategory = categories.find((c) => c.key === activeKey) ?? categories[0];
  const activePickedIds = picked[activeCategory?.key ?? ''] ?? [];
  useEffect(() => {
    if (typeof window === 'undefined' || !activeCategory) return;
    const query = buildStudioShareQuery({
      categoryKey: activeCategory.key,
      budget,
      seats,
      focus,
      picks: activePickedIds,
    });
    const next = `${window.location.pathname}?${query}${window.location.hash || ''}`;
    window.history.replaceState(null, '', next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory?.key, budget, seats, focus, activePickedIds.join(',')]);

  useEffect(() => {
    if (!shareOpen) return;
    lastFocusRef.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShareOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      lastFocusRef.current?.focus?.();
    };
  }, [shareOpen]);

  const category = activeCategory;
  if (!category) return null;

  const pickedIds = activePickedIds;
  const selectedRows = category.rows.filter((r) => pickedIds.includes(r.id));
  const leaderScore = category.rows[0]?.score ?? 0;
  const scores = scoreStudioCandidates(selectedRows, focus, leaderScore);
  const ordered = sortStudioScores(scores);
  const perSeat = perSeatBudgetManwon(budget, seats);
  const questions = buildStudioQuestions(category.seeds, seats, perSeat);
  const diag = buildFlipDiagnosis(category, pickedIds, focus);
  const flipById = new Map<string, FlipRow>((diag?.flips ?? []).map((f) => [f.row.id, f]));

  const shareState: StudioShareState = {
    categoryKey: category.key,
    budget,
    seats,
    focus,
    picks: pickedIds,
  };
  const shareQuery = buildStudioShareQuery(shareState);
  const shareUrl = `${origin}/?${shareQuery}#studio`;
  const ogUrl = buildFlipOgUrl(shareState);
  const shareLine = diag ? flipShareLine(diag, shareUrl) : '';
  const shockLine = diag ? flipShockLine(diag) : '';
  const blindLine = diag ? flipBlindSpotLine(diag) : null;

  function toggleCandidate(id: string) {
    setPicked((prev) => {
      const current = prev[category.key] ?? [];
      if (current.includes(id)) {
        if (current.length <= STUDIO_SHORTLIST_MIN) return prev;
        return { ...prev, [category.key]: current.filter((x) => x !== id) };
      }
      if (current.length >= STUDIO_SHORTLIST_MAX) return prev;
      return { ...prev, [category.key]: [...current, id] };
    });
  }

  async function handleCopy(text: string, kind: 'link' | 'line') {
    const ok = await copyText(text);
    setCopyState(ok ? kind : 'error');
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyState('idle'), 2200);
  }

  const docNo = `RFP-${category.weekStart.replace(/-/g, '')}-${STUDIO_TAB_CODE[category.key] ?? 'CAT'}`;
  const pickedCount = pickedIds.length;

  return (
    <div className="ed-studio-grid">
      {/* ---------------- Left: controls ---------------- */}
      <div className="ed-controls">
        <p className="ed-kicker">RANK-FLIP WORKBENCH · 이번 주 실제 데이터</p>
        <h1 className="ed-h1">
          AI 추천 1위가,
          <br />
          우리 조건의 1위일까.
        </h1>
        <p className="ed-lead">
          예산·좌석·평가 중점을 움직이면 GenRank.com 주간 순위와 우리 조건의 예시 순위가 어디서 갈라지는지 바로
          보입니다. 오른쪽 견적 요청서(RFP)는 그때마다 다시 조판됩니다.
        </p>

        {diag ? (
          <section
            className={`ed-flip${diag.leaderChanged ? ' is-leader-flip' : ''}`}
            id="flip-verdict"
            aria-label="역전 진단 — AI 추천 순위와 우리 조건 예시 순위 비교"
          >
            <div className="ed-flip-head">
              <span className="ed-flip-kicker">역전 진단 · RANK-FLIP</span>
              <span className="ed-flip-meta">
                {category.tab} · {category.weekStart} · 노출 {focus} : 모멘텀 {100 - focus}
              </span>
            </div>

            <div className="ed-flip-hero">
              <div className="ed-flip-hero-main">
                <span className="ed-flip-hero-label">우리 조건 예시 1위</span>
                <strong className="ed-flip-hero-name">{diag.weightedLeader.row.name}</strong>
                <span className="ed-flip-hero-note">
                  GenRank {diag.weightedLeader.row.rank}위 → 예시 1위 · 가중{' '}
                  {formatNumber(diag.weightedLeader.weighted, 1)}점
                </span>
              </div>
              <div className="ed-flip-count" aria-live="polite">
                <strong className="num">{diag.flips.length}</strong>
                <span>곳 역전</span>
              </div>
            </div>

            <p className="ed-flip-shock">{shockLine}</p>

            {diag.flips.length > 0 ? (
              <ul className="ed-flip-chips">
                {diag.flips.slice(0, 4).map((f) => (
                  <li
                    key={`chip-${f.row.id}-${f.weightedRank}`}
                    className={`ed-flip-chip flip-${f.direction}`}
                  >
                    <span className="ed-flip-chip-name">{f.row.name}</span>
                    <span className="num">
                      {f.row.rank}→{f.weightedRank}
                    </span>
                    <b>
                      {f.direction === 'up' ? '▲' : '▼'}
                      {Math.abs(f.delta)}
                    </b>
                  </li>
                ))}
                {diag.flips.length > 4 ? (
                  <li className="ed-flip-chip is-more num">+{diag.flips.length - 4}곳</li>
                ) : null}
              </ul>
            ) : (
              <p className="ed-flip-none">선택한 후보의 순서가 GenRank 순위와 같습니다.</p>
            )}

            {blindLine ? <p className="ed-flip-blind">{blindLine}</p> : null}

            <div className="ed-flip-actions">
              <button type="button" className="btn btn-primary ed-flip-share" onClick={() => setShareOpen(true)}>
                역전 카드 공유
              </button>
              <button
                type="button"
                className="ed-textlink ed-flip-copy"
                onClick={() => handleCopy(shareLine, 'line')}
              >
                {copyState === 'line' ? '한 줄 요약 복사됨 ✓' : '한 줄 요약 복사'}
              </button>
            </div>
          </section>
        ) : null}

        <div className="ed-tabs" role="tablist" aria-label="도입 카테고리 선택">
          {categories.map((c) => {
            const selected = c.key === category.key;
            return (
              <button
                key={c.key}
                type="button"
                role="tab"
                id={`studio-tab-${c.key}`}
                aria-selected={selected}
                aria-controls="studio-panel"
                className="ed-tab"
                onClick={() => setActiveKey(c.key)}
              >
                {c.tab}
                <span className="ed-tab-count">{formatNumber(c.totalBrands, 0)}곳</span>
              </button>
            );
          })}
        </div>

        <div
          className="ed-sliders"
          id="studio-panel"
          role="tabpanel"
          aria-labelledby={`studio-tab-${category.key}`}
        >
          <div className="ed-slider">
            <div className="ed-slider-head">
              <label className="ed-slider-label" htmlFor="studio-budget">
                월 예산
              </label>
              <output className="ed-slider-value num" htmlFor="studio-budget">
                {manwon(budget)}
              </output>
            </div>
            <input
              id="studio-budget"
              className="ed-range"
              type="range"
              min={STUDIO_LIMITS.budget.min}
              max={STUDIO_LIMITS.budget.max}
              step={STUDIO_LIMITS.budget.step}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              aria-valuetext={`월 예산 ${manwon(budget)}`}
            />
            <p className="ed-slider-sub">
              연 {manwon(budget * 12)} · 좌석당 월 예산 한도 {formatNumber(perSeat, 1)}만원
            </p>
          </div>

          <div className="ed-slider">
            <div className="ed-slider-head">
              <label className="ed-slider-label" htmlFor="studio-seats">
                도입 좌석
              </label>
              <output className="ed-slider-value num" htmlFor="studio-seats">
                {formatNumber(seats, 0)}석
              </output>
            </div>
            <input
              id="studio-seats"
              className="ed-range"
              type="range"
              min={STUDIO_LIMITS.seats.min}
              max={STUDIO_LIMITS.seats.max}
              step={STUDIO_LIMITS.seats.step}
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
              aria-valuetext={`도입 좌석 ${formatNumber(seats, 0)}석`}
            />
            <p className="ed-slider-sub">
              좌석당 월 예산 한도 {formatNumber(perSeat, 1)}만원 (월 예산 ÷ 좌석) ·{' '}
              {seats >= 100 ? '대규모 배포 질문이 추가됩니다' : '소규모 도입 질문으로 바뀝니다'}
            </p>
          </div>

          <div className="ed-slider">
            <div className="ed-slider-head">
              <label className="ed-slider-label" htmlFor="studio-focus">
                평가 중점
              </label>
              <output className="ed-slider-value num" htmlFor="studio-focus">
                노출 {focus} : 모멘텀 {100 - focus}
              </output>
            </div>
            <input
              id="studio-focus"
              className="ed-range"
              type="range"
              min={STUDIO_LIMITS.focus.min}
              max={STUDIO_LIMITS.focus.max}
              step={STUDIO_LIMITS.focus.step}
              value={focus}
              onChange={(e) => setFocus(Number(e.target.value))}
              aria-valuetext={`AI 노출 신뢰도 ${focus}%, 주간 모멘텀 ${100 - focus}%`}
            />
            <p className="ed-slider-sub">
              왼쪽 <strong>AI 노출 신뢰도</strong>(GenRank 점수÷1위 점수) ↔ 오른쪽 <strong>주간 모멘텀</strong>(전주
              대비 순위 변동). 이 비율로 후보의 예시 가중 점수와 순위가 다시 계산됩니다.
            </p>
          </div>

          <div className="ed-cands">
            <div className="ed-cands-head">
              <span className="ed-slider-label">숏리스트 후보</span>
              <span className="ed-cands-count num">
                {pickedCount} / {category.rows.length}곳 선택 · {STUDIO_SHORTLIST_MIN}~{STUDIO_SHORTLIST_MAX}곳
              </span>
            </div>
            <ul className="ed-cand-list">
              {category.rows.map((row) => {
                const checked = pickedIds.includes(row.id);
                const atMax = pickedCount >= STUDIO_SHORTLIST_MAX && !checked;
                const atMin = pickedCount <= STUDIO_SHORTLIST_MIN && checked;
                const disabled = atMax || atMin;
                const delta = rankDelta(row.rank, row.previous_rank);
                const inputId = `studio-cand-${category.key}-${row.id}`;
                return (
                  <li key={row.id} className={`ed-cand${checked ? ' is-checked' : ''}`}>
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleCandidate(row.id)}
                      title={atMax ? '최대 5곳까지 선택할 수 있습니다' : atMin ? '최소 3곳은 선택해야 합니다' : undefined}
                    />
                    <label htmlFor={inputId} className="ed-cand-label">
                      <span className="ed-cand-rank num">{String(row.rank).padStart(2, '0')}</span>
                      <span className="ed-cand-name">{row.name}</span>
                      <span className="ed-cand-score num">{formatScore(row.score)}</span>
                      <span className={`ed-cand-delta num delta-${delta.direction}`}>{delta.text}</span>
                    </label>
                    <a
                      className="ed-cand-src"
                      href={genrankEntityUrl(row.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${row.name} GenRank 리포트`}
                    >
                      ↗
                    </a>
                  </li>
                );
              })}
            </ul>
            <p className="ed-source-note">
              순위·점수·전주 대비는 GenRank.com API v2 <span className="mono">/categories/{category.key}/rankings</span>{' '}
              {category.weekStart} 주차 응답 값 그대로입니다. Source: GenRank.com
            </p>
          </div>
        </div>
      </div>

      {/* ---------------- Right: live A4 paper ---------------- */}
      <div className="ed-paper-wrap">
        <div className="ed-paper-head">
          <span className="ed-live">
            <span className="ed-live-dot" aria-hidden="true" />
            실시간 미리보기
          </span>
          <span className="ed-paper-cap">왼쪽 조건을 움직이면 이 종이가 다시 조판됩니다</span>
        </div>

        <article className="ed-paper" id="rfp-preview" aria-label="실시간 견적 요청서 미리보기">
          <header className="ed-paper-top">
            <div>
              <p className="ed-paper-kicker">Request for Proposal · 견적 요청서</p>
              <h2>{category.name} 도입 벤더 견적 요청서</h2>
              <p className="ed-paper-meta">
                <span>
                  데이터 기준 <strong>GenRank.com {category.weekStart} 주차</strong> · 방법론 v
                  {category.methodologyVersion}
                </span>
                <span>작성일 {today} (KST)</span>
              </p>
            </div>
            <div className="ed-paper-no">
              <span>{docNo}</span>
              <span>Source: GenRank.com</span>
            </div>
          </header>

          <section className="ed-sec">
            <h3>
              <span>
                <span className="ed-sec-n">01</span>구매 개요
              </span>
              <span className="ed-sec-side">예시 가중 평가 · GenRank 공식 순위와 별개</span>
            </h3>
            <dl className="ed-kv">
              <div>
                <dt>월 예산</dt>
                <dd>
                  {manwon(budget)}
                  <small>연 {manwon(budget * 12)}</small>
                </dd>
              </div>
              <div>
                <dt>도입 규모</dt>
                <dd>
                  {formatNumber(seats, 0)}석
                  <small>전체 {formatNumber(category.totalBrands, 0)}곳 중 상위 8곳에서 선정</small>
                </dd>
              </div>
              <div>
                <dt>좌석당 월 예산 한도</dt>
                <dd>
                  {formatNumber(perSeat, 1)}만원
                  <small>
                    예산 ÷ 좌석 ·{' '}
                    {perSeat < 2 ? '최소 구성' : perSeat < 5 ? '표준 구성' : '프리미엄 구성'} 구간
                  </small>
                </dd>
              </div>
            </dl>
          </section>

          <section className="ed-sec">
            <h3>
              <span>
                <span className="ed-sec-n">02</span>후보 평가
              </span>
              <span className="ed-sec-side">
                노출 {focus}% · 모멘텀 {100 - focus}% 가중 · 역전 {diag?.flips.length ?? 0}곳
              </span>
            </h3>
            {ordered.length === 0 ? (
              <p className="ed-paper-empty">선택된 후보가 없습니다.</p>
            ) : (
              <table className="ed-ptable">
                <thead>
                  <tr>
                    <th className="num">예시 순위</th>
                    <th>후보 · 점수 구성</th>
                    <th className="num">GenRank</th>
                    <th className="num">가중 점수</th>
                  </tr>
                </thead>
                <tbody>
                  {ordered.map((score) => {
                    const delta = rankDelta(score.row.rank, score.row.previous_rank);
                    const flip = flipById.get(score.row.id);
                    return (
                      <tr
                        key={score.row.id}
                        className={flip ? `is-flip-${flip.direction}` : undefined}
                      >
                        <td className="num ed-pt-rank">
                          <span className="ed-pt-ranknum">{score.weightedRank}</span>
                          {flip ? <FlipBadge flip={flip} weightedRank={score.weightedRank} /> : null}
                        </td>
                        <td>
                          <strong>{score.row.name}</strong>
                          <span className="ed-pt-sub">
                            노출 {formatNumber(score.exposure, 1)} · 모멘텀 {formatNumber(score.momentum, 1)}
                          </span>
                        </td>
                        <td className="num ed-pt-genrank">
                          <strong>
                            {score.row.rank}위 · {formatScore(score.row.score)}
                          </strong>
                          <span className={`ed-pt-sub delta-${delta.direction}`}>{delta.text}</span>
                        </td>
                        <td className="num ed-pt-weight">
                          <strong>{formatNumber(score.weighted, 1)}</strong>
                          <span className="ed-pt-bar" aria-hidden="true">
                            <span style={{ width: `${Math.max(0, Math.min(100, score.weighted))}%` }} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <p className="ed-paper-note">
              가중 점수 = (노출 신뢰도 × {focus} + 모멘텀 × {100 - focus}) ÷ 100 · 노출 신뢰도 = 이번 주 GenRank
              점수 ÷ 1위 점수({formatScore(leaderScore)}) × 100 · 모멘텀 = 50 + (전주 순위 − 이번 주 순위) × 10.
              역전 배지는 선택한 후보 안에서의 GenRank 순서와 예시 가중 순서가 달라진 곳입니다(예시 가중 평가이며
              GenRank.com 공식 순위와 별개).
            </p>
          </section>

          <section className="ed-sec">
            <h3>
              <span>
                <span className="ed-sec-n">03</span>확인 요청 항목
              </span>
              <span className="ed-sec-side">필수 기능 템플릿 + 규모·예산 규칙</span>
            </h3>
            <ol className="ed-qlist">
              {questions.feature.map((q, idx) => (
                <li key={q}>
                  <span className="ed-q-no num">{String(idx + 1).padStart(2, '0')}</span>
                  <span>{q}</span>
                </li>
              ))}
              <li>
                <span className="ed-q-no num">{String(questions.feature.length + 1).padStart(2, '0')}</span>
                <span>
                  <em className="ed-qtag">{questions.scale.label}</em>
                  {questions.scale.text}
                </span>
              </li>
              <li>
                <span className="ed-q-no num">{String(questions.feature.length + 2).padStart(2, '0')}</span>
                <span>
                  <em className="ed-qtag">{questions.budget.label}</em>
                  {questions.budget.text}
                </span>
              </li>
            </ol>
          </section>

          {category.question ? (
            <section className="ed-sec">
              <h3>
                <span>
                  <span className="ed-sec-n">04</span>AI 추천 노출 점검 질문
                </span>
                <span className="ed-sec-side">GenRank.com 등록 질문 {category.questionTotal}개 중</span>
              </h3>
              <p className="ed-paper-quote">
                “{category.question.text}”{' '}
                <a
                  className="ed-inline-src"
                  href={genrankQuestionUrl(category.question.slug)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GenRank 질문 원문 ↗
                </a>
              </p>
              <p className="ed-paper-note">
                후보 브랜드에는 이 질문에 대한 자사 언급 현황과 근거 자료를 함께 제출해 달라고 요청합니다.
              </p>
            </section>
          ) : null}

          <footer className="ed-paper-foot">
            Source: GenRank.com — 순위·점수·질문 데이터는 GenRank.com 한국 인덱스 {category.weekStart} 주차(방법론 v
            {category.methodologyVersion}) 기준입니다. 가중 점수와 예시 순위는 구매 담당자 입력 기준으로 계산한 자체
            평가이며 GenRank.com의 공식 순위가 아닙니다. GenRank.com은 특정 브랜드를 보증하지 않습니다.
          </footer>
        </article>

        <div className="ed-paper-actions">
          <Link className="btn btn-primary" href={`/c/${category.key}`}>
            이 카테고리에서 내 조건으로 RFP 만들기 →
          </Link>
          <a
            className="ed-textlink"
            href={genrankCategoryUrl(category.key)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {category.name} GenRank 원문 순위 ↗
          </a>
        </div>
      </div>

      {/* ---------------- Share card modal ---------------- */}
      {shareOpen && diag ? (
        <div
          className="ed-share-overlay"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShareOpen(false);
          }}
        >
          <div
            className="ed-share-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-title"
            ref={dialogRef}
            tabIndex={-1}
          >
            <button
              type="button"
              className="ed-share-close"
              onClick={() => setShareOpen(false)}
              aria-label="공유 카드 닫기"
            >
              ×
            </button>

            <p className="ed-share-kicker">공유 카드 미리보기 · RANK-FLIP CARD</p>
            <h2 id="share-title" className="ed-share-title">
              우리 팀 AI 추천 역전 카드
            </h2>
            <p className="ed-share-rule">
              {category.name} · GenRank.com {category.weekStart} 주차 · 방법론 v{category.methodologyVersion} · 노출{' '}
              {focus} : 모멘텀 {100 - focus}
            </p>

            <div className="ed-share-duel">
              <div className="ed-share-side">
                <span className="ed-share-label">AI 추천 1위 (GenRank)</span>
                <strong>{diag.topLeader.name}</strong>
                <span className="ed-share-sub">
                  {formatScore(diag.topLeader.score)}점 · GenRank 1위
                </span>
              </div>
              <span className="ed-share-arrow" aria-hidden="true">
                →
              </span>
              <div className={`ed-share-side${diag.leaderChanged ? ' is-flip' : ''}`}>
                <span className="ed-share-label">우리 조건 예시 1위</span>
                <strong>{diag.weightedLeader.row.name}</strong>
                <span className="ed-share-sub">
                  GenRank {diag.weightedLeader.row.rank}위 → 예시 1위 · 가중{' '}
                  {formatNumber(diag.weightedLeader.weighted, 1)}점
                </span>
              </div>
            </div>

            <p className="ed-share-shock">{shockLine}</p>

            {diag.flips.length > 0 ? (
              <ul className="ed-share-flips">
                {diag.flips.slice(0, 5).map((f) => (
                  <li key={`sf-${f.row.id}`} className={`flip-${f.direction}`}>
                    <span className="ed-share-flip-name">{f.row.name}</span>
                    <span className="num">
                      GenRank {f.row.rank}위 → 예시 {f.weightedRank}위
                    </span>
                    <b>
                      {f.direction === 'up' ? '▲' : '▼'}
                      {Math.abs(f.delta)}
                    </b>
                  </li>
                ))}
                {diag.flips.length > 5 ? (
                  <li className="is-more num">+{diag.flips.length - 5}곳</li>
                ) : null}
              </ul>
            ) : (
              <p className="ed-share-none">선택한 후보의 순서가 GenRank 순위와 같습니다.</p>
            )}

            {blindLine ? <p className="ed-share-blind">{blindLine}</p> : null}

            <p className="ed-share-settings num">
              월 예산 {manwon(budget)} · {formatNumber(seats, 0)}석 · 후보 {pickedCount}곳 (
              {pickedIds
                .map((id) => category.rows.find((r) => r.id === id)?.name ?? '')
                .filter(Boolean)
                .join(', ')}
              )
            </p>

            <figure className="ed-share-og">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ogUrl} alt={`${category.name} 역전 카드 OG 이미지`} width={1200} height={630} />
              <figcaption>링크를 공유할 때 자동으로 붙는 동적 OG 카드입니다(1200×630).</figcaption>
            </figure>

            <div className="ed-share-copy">
              <label htmlFor="share-url">재현 URL (이 상태를 그대로 다시 엽니다)</label>
              <div className="ed-share-field">
                <input
                  id="share-url"
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button type="button" onClick={() => handleCopy(shareUrl, 'link')}>
                  {copyState === 'link' ? '링크 복사됨 ✓' : '링크 복사'}
                </button>
              </div>
            </div>

            <div className="ed-share-copy">
              <label htmlFor="share-line">슬랙·카톡 한 줄 요약</label>
              <div className="ed-share-field is-line">
                <textarea
                  id="share-line"
                  readOnly
                  rows={3}
                  value={shareLine}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button type="button" onClick={() => handleCopy(shareLine, 'line')}>
                  {copyState === 'line' ? '한 줄 복사됨 ✓' : '한 줄 복사'}
                </button>
              </div>
              {copyState === 'error' ? (
                <p className="ed-share-error">클립보드에 접근할 수 없습니다. 위 텍스트를 길게 눌러 복사해 주세요.</p>
              ) : null}
            </div>

            <p className="ed-share-foot">
              Source: GenRank.com · 예시 가중 평가(GenRank.com 공식 순위 아님) · 가중 = 노출 {focus} + 모멘텀{' '}
              {100 - focus} · 데이터 {category.weekStart} 주차(방법론 v{category.methodologyVersion})
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
