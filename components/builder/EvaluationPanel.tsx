'use client';

import Link from 'next/link';
import type { CSSProperties } from 'react';

import {
  FEATURE_STATE_LABEL,
  emptyCandidateState,
  setFeatureState,
  sortEvaluations,
  type BuilderState,
  type CandidateEvaluation,
  type CandidateState,
  type FeatureState,
} from '@/lib/scoring';
import { DIMENSIONS } from '@/lib/presets';
import { formatManwon, formatNumber, formatScore, rankDelta } from '@/lib/format';
import { MAX_QUOTE_MANWON, parseNonNegativeNumber } from '@/lib/parse';
import { genrankEntityUrl } from '@/lib/urls';

interface Props {
  state: BuilderState;
  evaluations: CandidateEvaluation[];
  weekStart: string;
  onCandidate: (id: string, updater: (c: CandidateState) => CandidateState) => void;
  onGoShortlist: () => void;
  onOpenDocument: () => void;
  onExportEvaluationCsv: () => void;
  onExportChecklistCsv: () => void;
}

function parseOptionalInt(raw: string): number | null {
  return parseNonNegativeNumber(raw, { integer: true, max: MAX_QUOTE_MANWON });
}

function RatingControl({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <div className="rating-select" role="group" aria-label={`${name} ${label}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          aria-label={`${n}점`}
          onClick={() => onChange(value === n ? null : n)}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

export function EvaluationPanel({
  state,
  evaluations,
  weekStart,
  onCandidate,
  onGoShortlist,
  onOpenDocument,
  onExportEvaluationCsv,
  onExportChecklistCsv,
}: Props) {
  const includedRequirements = state.requirements.filter((r) => r.included);

  if (evaluations.length === 0) {
    return (
      <section className="panel">
        <div className="paper-empty">
          <p>평가할 후보가 없습니다. 먼저 GenRank 순위에서 후보를 3~5곳 선택해 주세요.</p>
          <div style={{ marginTop: 14 }}>
            <button type="button" className="btn btn-primary" onClick={onGoShortlist}>
              후보 선택으로
            </button>
          </div>
        </div>
      </section>
    );
  }

  const ordered = sortEvaluations(evaluations);

  const gridStyle = { '--cols': evaluations.length } as CSSProperties;
  const completeCount = evaluations.filter((e) => e.total !== null).length;
  const weightTotal = DIMENSIONS.reduce(
    (sum, d) => sum + Math.max(0, state.weights[d.id] ?? 0),
    0,
  );
  const fitWeight = Math.max(0, state.weights.fit ?? 0);

  return (
    <div className="builder-stack">
      {weightTotal <= 0 ? (
        <p className="warn-line no-print" role="status" style={{ marginTop: 0 }}>
          모든 평가 가중치가 0입니다. &lsquo;요구조건·가중치&rsquo; 단계에서 하나 이상 0보다 크게 설정해야 종합점수가
          계산됩니다.
        </p>
      ) : null}
      {includedRequirements.length === 0 && fitWeight > 0 ? (
        <p className="warn-line no-print" role="status" style={{ marginTop: 0 }}>
          포함된 필수 항목이 없어 &lsquo;필수 기능 충족도&rsquo;를 산정할 수 없습니다. 항목을 추가하거나 가중치를 0으로
          두세요.
        </p>
      ) : null}
      {evaluations.length < 3 ? (
        <p className="warn-line no-print" role="status" style={{ marginTop: 0 }}>
          후보가 {evaluations.length}곳뿐입니다. 비교표는 그대로 계산되지만 3곳 이상일 때 차이를 보기 좋습니다.{' '}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onGoShortlist}>
            후보 더 고르기
          </button>
        </p>
      ) : null}
      {completeCount > 0 && completeCount < evaluations.length ? (
        <p className="warn-line no-print" role="status" style={{ marginTop: 0 }}>
          종합 순위는 가중치가 있는 모든 항목에 값이 들어간 후보만 매김니다. 현재 {completeCount}곳 완료 ·{' '}
          {evaluations.length - completeCount}곳 미입력 항목이 남아 있습니다.
        </p>
      ) : null}
      {completeCount === 0 ? (
        <p className="notice-line no-print" role="status" style={{ marginTop: 0 }}>
          종합 순위는 가중치가 있는 모든 항목에 값이 들어간 후보만 매김니다. 쓰지 않는 항목은 &lsquo;요구조건·가중치&rsquo;
          단계에서 가중치를 0으로 두면 그 항목을 빼고 순위를 계산합니다.
        </p>
      ) : null}

      <section className="panel" aria-labelledby="eval-title">
        <div className="panel-head">
          <div>
            <h3 id="eval-title">가중 평가표</h3>
            <p className="panel-note">
              행은 평가 항목, 열은 후보입니다. 표 안에 견적가·평점·메모를 직접 입력하면 종합점수가 바로 바뀝니다.
            </p>
          </div>
          <span className="tag">기준 주차 {weekStart}</span>
        </div>

        <div className="mobile-cards" style={{ marginBottom: 16 }}>
          {ordered.map((ev) => (
            <div className="mobile-cand" key={ev.id}>
              <h4>
                <Link href={`/b/${ev.id}`} style={{ textDecoration: 'none' }}>
                  {ev.row.name}
                </Link>{' '}
                <span className="faint" style={{ fontWeight: 400, fontSize: 12 }}>
                  GenRank {ev.row.rank}위 · {formatScore(ev.row.score)}점 ·{' '}
                  <a
                    href={genrankEntityUrl(ev.row.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-source"
                  >
                    GenRank 리포트 ↗
                  </a>
                </span>
              </h4>
              <div className="mobile-metric">
                <span className="m-label">가중 종합점수</span>
                <strong className="num">
                  {ev.total !== null
                    ? `${formatNumber(ev.total, 1)}점 (종합 ${ev.rankByTotal}위)`
                    : ev.provisionalTotal !== null
                      ? `부분 산정 ${formatNumber(ev.provisionalTotal, 1)}점 (${ev.appliedWeightPercent}%)`
                      : '미산정'}
                </strong>
              </div>
              <div className="mobile-metric">
                <span className="m-label">예산 적합도</span>
                <span className="num">{ev.scores.budget !== null ? formatNumber(ev.scores.budget, 1) : '미입력'}</span>
              </div>
              <div className="mobile-metric">
                <span className="m-label">필수 기능 충족도</span>
                <span className="num">
                  {ev.scores.fit !== null
                    ? `${formatNumber(ev.scores.fit, 1)} (${ev.featureCounts.confirmed}/${ev.featureCounts.total})`
                    : '미입력'}
                </span>
              </div>
            </div>
          ))}
          <p className="hint" style={{ marginTop: 10 }}>
            입력은 아래 평가표를 좌우로 밀어서 하거나 데스크톱 화면에서 진행하세요.
          </p>
        </div>

        <div className="table-scroll">
          <div className="eval-grid" style={gridStyle}>
            <div className="eg-head eg-rowlabel">
              평가 항목
              <span className="hint">GenRank 데이터와 직접 입력을 구분합니다</span>
            </div>
            {evaluations.map((ev) => {
              const delta = rankDelta(ev.row.rank, ev.row.previous_rank);
              return (
                <div className="eg-head" key={ev.id}>
                  <span className="rank">
                    GenRank {ev.row.rank}위{' '}
                    <span className={`delta-${delta.direction}`}>{delta.text}</span>
                  </span>
                  <span className="cand-name">
                    <Link href={`/b/${ev.row.id}`}>{ev.row.name}</Link>
                  </span>
                  <a
                    className="icon-link"
                    href={genrankEntityUrl(ev.row.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    GenRank 리포트 ↗
                  </a>
                </div>
              );
            })}

            {/* GenRank score — fixed data */}
            <div className="eg-rowlabel">
              GenRank 점수
              <span className="hint">Source: GenRank.com</span>
            </div>
            {evaluations.map((ev) => (
              <div key={ev.id}>
                <span className="num" style={{ fontWeight: 600 }}>
                  {formatScore(ev.row.score)}
                </span>
                <span className="cell-sub">
                  전주 {ev.row.previous_rank !== null ? `${ev.row.previous_rank}위` : '신규'}
                </span>
              </div>
            ))}

            {/* Exposure score */}
            <div className="eg-rowlabel">
              AI 노출 점수
              <span className="hint">후보 중 최고 GenRank 점수 = 100</span>
            </div>
            {evaluations.map((ev) => (
              <div key={ev.id}>
                {ev.scores.exposure !== null ? (
                  <>
                    <span className="num" style={{ fontWeight: 600 }}>
                      {formatNumber(ev.scores.exposure, 1)}
                    </span>
                    <div className="bar">
                      <div className="bar-fill" style={{ width: `${ev.scores.exposure}%` }} />
                    </div>
                  </>
                ) : (
                  <span className="faint">—</span>
                )}
              </div>
            ))}

            {/* Annual cost input */}
            <div className="eg-rowlabel">
              예상 연간 비용
              <span className="hint">후보 견적가를 직접 입력 (만원/년)</span>
            </div>
            {evaluations.map((ev) => {
              const input = state.candidates[ev.id] ?? emptyCandidateState();
              return (
                <div key={ev.id}>
                  <div className="input-group">
                    <input
                      className="input input-sm num"
                      type="number"
                      min={0}
                      step={10}
                      inputMode="numeric"
                      placeholder="예: 1200"
                      value={input.costAnnual ?? ''}
                      onChange={(e) =>
                        onCandidate(ev.id, (c) => ({
                          ...c,
                          costAnnual: parseOptionalInt(e.target.value),
                        }))
                      }
                      aria-label={`${ev.row.name} 예상 연간 비용(만원)`}
                    />
                    <span className="unit">만원/년</span>
                  </div>
                  {input.costAnnual !== null ? (
                    <span className="cell-sub">월 환산 {formatManwon(Math.round(input.costAnnual / 12))}</span>
                  ) : null}
                </div>
              );
            })}

            {/* Budget fit */}
            <div className="eg-rowlabel">
              예산 적합도
              <span className="hint">
                월 예산 {state.budgetMonthly !== null ? formatManwon(state.budgetMonthly) : '미입력'} 기준
              </span>
            </div>
            {evaluations.map((ev) => {
              const score = ev.scores.budget;
              return (
                <div key={ev.id}>
                  {score !== null ? (
                    <>
                      <span className="num" style={{ fontWeight: 600 }}>
                        {formatNumber(score, 1)}
                      </span>
                      <div className="bar">
                        <div
                          className={`bar-fill${score < 100 ? ' is-warn' : ''}`}
                          style={{ width: `${score}%` }}
                        />
                      </div>
                      <span className="cell-sub">{score >= 100 ? '예산 이내' : '예산 초과 — 비율만큼 감점'}</span>
                    </>
                  ) : (
                    <span className="faint" style={{ fontSize: 12 }}>
                      예산과 견적가를 모두 입력하면 계산됩니다
                    </span>
                  )}
                </div>
              );
            })}

            {/* Feature fit */}
            <div className="eg-rowlabel">
              필수 기능 충족도
              <span className="hint">확인됨 비율 · 아래 매트릭스에서 입력</span>
            </div>
            {evaluations.map((ev) => {
              const score = ev.scores.fit;
              return (
                <div key={ev.id}>
                  {score !== null ? (
                    <>
                      <span className="num" style={{ fontWeight: 600 }}>
                        {formatNumber(score, 1)}
                      </span>
                      <div className="bar">
                        <div className="bar-fill" style={{ width: `${score}%` }} />
                      </div>
                      <span className="cell-sub">
                        확인 {ev.featureCounts.confirmed} · 확인 필요 {ev.featureCounts.unconfirmed} · 불가{' '}
                        {ev.featureCounts.missing}
                      </span>
                    </>
                  ) : (
                    <span className="faint" style={{ fontSize: 12 }}>
                      {includedRequirements.length === 0
                        ? '포함된 필수 항목이 없습니다'
                        : '기능 확인 미입력 — 아래 매트릭스에서 선택'}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Ease */}
            <div className="eg-rowlabel">
              도입·운영 편의
              <span className="hint">직접 평가 1~5 (5 = 100점)</span>
            </div>
            {evaluations.map((ev) => {
              const input = state.candidates[ev.id] ?? emptyCandidateState();
              return (
                <div key={ev.id}>
                  <RatingControl
                    name={ev.row.name}
                    label="도입·운영 편의"
                    value={input.ease}
                    onChange={(v) => onCandidate(ev.id, (c) => ({ ...c, ease: v }))}
                  />
                  {ev.scores.ease !== null ? (
                    <span className="cell-sub">환산 {formatNumber(ev.scores.ease, 0)}점</span>
                  ) : null}
                </div>
              );
            })}

            {/* Support */}
            <div className="eg-rowlabel">
              지원·안정성
              <span className="hint">직접 평가 1~5 (5 = 100점)</span>
            </div>
            {evaluations.map((ev) => {
              const input = state.candidates[ev.id] ?? emptyCandidateState();
              return (
                <div key={ev.id}>
                  <RatingControl
                    name={ev.row.name}
                    label="지원·안정성"
                    value={input.support}
                    onChange={(v) => onCandidate(ev.id, (c) => ({ ...c, support: v }))}
                  />
                  {ev.scores.support !== null ? (
                    <span className="cell-sub">환산 {formatNumber(ev.scores.support, 0)}점</span>
                  ) : null}
                </div>
              );
            })}

            {/* Note */}
            <div className="eg-rowlabel">
              메모
              <span className="hint">RFP 문서 후보별 요청 사항에 함께 적힙니다</span>
            </div>
            {evaluations.map((ev) => {
              const input = state.candidates[ev.id] ?? emptyCandidateState();
              return (
                <div key={ev.id}>
                  <input
                    className="input input-sm"
                    type="text"
                    placeholder="예: 도입 상담 2회 제공"
                    maxLength={120}
                    value={input.note}
                    onChange={(e) => onCandidate(ev.id, (c) => ({ ...c, note: e.target.value }))}
                    aria-label={`${ev.row.name} 메모`}
                  />
                </div>
              );
            })}

            {/* Total */}
            <div className="eg-rowlabel" style={{ color: 'var(--ink)' }}>
              가중 종합점수
              <span className="hint">가중치 항목을 모두 입력한 후보만 순위 산정</span>
            </div>
            {evaluations.map((ev) => (
              <div key={ev.id} style={{ background: 'var(--surface-subtle)' }}>
                {ev.total !== null ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                      <span className="score-big">{formatNumber(ev.total, 1)}</span>
                      <span className="tag tag-accent">종합 {ev.rankByTotal}위</span>
                    </div>
                    <div className="bar">
                      <div className="bar-fill" style={{ width: `${Math.min(100, ev.total)}%` }} />
                    </div>
                    <div className="score-sub">반영 가중치 {ev.appliedWeightPercent}% · 완료</div>
                  </>
                ) : ev.provisionalTotal !== null ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                      <span className="score-big" style={{ color: 'var(--muted)' }}>
                        {formatNumber(ev.provisionalTotal, 1)}
                      </span>
                      <span className="tag">부분 산정</span>
                    </div>
                    <div className="bar">
                      <div
                        className="bar-fill is-warn"
                        style={{ width: `${Math.min(100, ev.provisionalTotal)}%` }}
                      />
                    </div>
                    <div className="score-sub">
                      반영 가중치 {ev.appliedWeightPercent}% · 미입력:{' '}
                      {ev.missing.map((id) => DIMENSIONS.find((d) => d.id === id)?.shortLabel ?? id).join(', ')}
                    </div>
                    <div className="score-sub">모든 가중치 항목을 입력하면 종합 순위가 산정됩니다</div>
                  </>
                ) : (
                  <span className="faint" style={{ fontSize: 12 }}>
                    가중치가 있는 항목의 값을 입력하면 산정됩니다
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        <p className="disclaimer">
          GenRank 순위·점수만 GenRank.com 데이터({weekStart} 주차, Source: GenRank.com)입니다. AI 노출 점수는 그
          점수를 후보 최고점=100으로 환산한 값이며, 예산 적합도·기능 충족도·편의·지원·가중 종합점수는 입력값으로
          계산한 자체 평가입니다. 종합 순위는 GenRank.com 순위가 아닙니다.
        </p>
      </section>

      <section className="panel" aria-labelledby="matrix-title">
        <div className="panel-head">
          <div>
            <h3 id="matrix-title">필수 기능 확인</h3>
            <p className="panel-note">
              각 후보가 항목을 제공하는지 확인한 상태를 고릅니다. &lsquo;확인 필요&rsquo;와 &lsquo;불가&rsquo; 항목은
              RFP 질문으로 자동 생성됩니다.
            </p>
          </div>
          <span className="tag">{includedRequirements.length}개 항목</span>
        </div>

        {includedRequirements.length === 0 ? (
          <p className="panel-note">
            포함된 필수 항목이 없습니다. &lsquo;요구조건·가중치&rsquo; 단계에서 항목을 추가하거나 체크를 켜세요.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="table table-compact">
              <thead>
                <tr>
                  <th style={{ minWidth: 170 }}>확인 항목</th>
                  {evaluations.map((ev) => (
                    <th key={ev.id} style={{ minWidth: 168 }}>
                      {ev.row.name}
                      <span className="cell-sub">GenRank {ev.row.rank}위</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {includedRequirements.map((req) => (
                  <tr key={req.id}>
                    <td>{req.label}</td>
                    {evaluations.map((ev) => {
                      const current: FeatureState = state.candidates[ev.id]?.features[req.id] ?? 'unconfirmed';
                      return (
                        <td key={ev.id}>
                          <div className="seg" role="group" aria-label={`${ev.row.name} ${req.label} 상태`}>
                            {(['confirmed', 'unconfirmed', 'missing'] as FeatureState[]).map((st) => (
                              <button
                                key={st}
                                type="button"
                                data-state={st}
                                aria-pressed={current === st}
                                onClick={() => onCandidate(ev.id, (c) => setFeatureState(c, req.id, st))}
                              >
                                {FEATURE_STATE_LABEL[st]}
                              </button>
                            ))}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' }}>
        <button type="button" className="btn" onClick={onExportEvaluationCsv}>
          평가표 CSV 내려받기
        </button>
        <button type="button" className="btn" onClick={onExportChecklistCsv}>
          RFP 체크리스트 CSV 내려받기
        </button>
        <button type="button" className="btn btn-primary" onClick={onOpenDocument}>
          RFP 문서 보기
        </button>
      </div>
    </div>
  );
}
