'use client';

import Link from 'next/link';
import { useState } from 'react';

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
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from '@/lib/urls';

interface Props {
  categories: StudioCategoryData[];
  /** YYYY-MM-DD (KST), computed on the server so SSR and hydration match. */
  today: string;
}

function manwon(value: number): string {
  return `${formatNumber(value, 0)}만원`;
}

/**
 * v3 editorial split-pane workbench.
 *
 * Left: category tabs, budget / seats / weighting-focus sliders, candidate toggles.
 * Right: a live A4 "paper" RFP that is re-typeset on every change — weighted scores and
 * order, per-seat budget line and confirmation questions all recalculate in place.
 * Every vendor number comes from GenRank.com API v2 rows passed in from the server.
 */
export function RfpStudio({ categories, today }: Props) {
  const [activeKey, setActiveKey] = useState(categories[0]?.key ?? '');
  const [budget, setBudget] = useState<number>(STUDIO_DEFAULTS.budget);
  const [seats, setSeats] = useState<number>(STUDIO_DEFAULTS.seats);
  const [focus, setFocus] = useState<number>(STUDIO_DEFAULTS.focus);
  const [picked, setPicked] = useState<Record<string, string[]>>(() => {
    const initial: Record<string, string[]> = {};
    for (const category of categories) {
      initial[category.key] = category.rows.slice(0, STUDIO_SHORTLIST_MAX).map((r) => r.id);
    }
    return initial;
  });

  const category = categories.find((c) => c.key === activeKey) ?? categories[0];
  if (!category) return null;

  const pickedIds = picked[category.key] ?? [];
  const selectedRows = category.rows.filter((r) => pickedIds.includes(r.id));
  const leaderScore = category.rows[0]?.score ?? 0;
  const scores = scoreStudioCandidates(selectedRows, focus, leaderScore);
  const ordered = sortStudioScores(scores);
  const perSeat = perSeatBudgetManwon(budget, seats);
  const questions = buildStudioQuestions(category.seeds, seats, perSeat);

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

  const docNo = `RFP-${category.weekStart.replace(/-/g, '')}-${STUDIO_TAB_CODE[category.key] ?? 'CAT'}`;
  const pickedCount = pickedIds.length;

  return (
    <div className="ed-studio-grid">
      {/* ---------------- Left: controls ---------------- */}
      <div className="ed-controls">
        <p className="ed-kicker">RFP WORKBENCH · 이번 주 실제 데이터</p>
        <h1 className="ed-h1">
          이번 주 순위로,
          <br />
          견적 요청서를 조판합니다.
        </h1>
        <p className="ed-lead">
          예산·좌석·평가 중점을 움직여 보세요. GenRank.com 한국 인덱스 {category.weekStart} 주차 상위 8곳에서
          후보를 고르면, 오른쪽 견적 요청서(RFP)가 그 자리에서 다시 계산됩니다.
        </p>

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
                노출 {focus}% · 모멘텀 {100 - focus}% 가중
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
                    return (
                      <tr key={score.row.id}>
                        <td className="num ed-pt-rank">{score.weightedRank}</td>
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
              점수 ÷ 1위 점수({formatScore(leaderScore)}) × 100 · 모멘텀 = 50 + (전주 순위 − 이번 주 순위) × 10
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
    </div>
  );
}
