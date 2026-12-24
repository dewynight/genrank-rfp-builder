'use client';

import { Fragment } from 'react';

import {
  COMMON_RFP_REQUESTS,
  DEPLOYMENT_OPTIONS,
  DIMENSIONS,
  type DimensionId,
} from '@/lib/presets';
import {
  FEATURE_STATE_LABEL,
  emptyCandidateState,
  sortEvaluations,
  type BuilderState,
  type CandidateEvaluation,
  type FeatureState,
} from '@/lib/scoring';
import { formatManwon, formatNumber, formatScore, rankDelta, todayIsoDateKst } from '@/lib/format';
import type { CategoryQuestion } from '@/lib/types';
import { genrankEntityUrl, genrankQuestionUrl } from '@/lib/urls';

interface Props {
  categoryKey: string;
  categoryName: string;
  categoryNameEn: string;
  weekStart: string;
  methodologyVersion: string;
  totalBrands: number;
  /** Number of ranked rows the shortlist could pick from (top 50). */
  rankedCount: number;
  state: BuilderState;
  evaluations: CandidateEvaluation[];
  normalizedWeights: Record<DimensionId, number>;
  questions: CategoryQuestion[];
  onBackToEvaluation: () => void;
  onExportEvaluationCsv: () => void;
  onExportChecklistCsv: () => void;
}

export function DocumentView({
  categoryKey,
  categoryName,
  categoryNameEn,
  weekStart,
  methodologyVersion,
  totalBrands,
  rankedCount,
  state,
  evaluations,
  normalizedWeights,
  questions,
  onBackToEvaluation,
  onExportEvaluationCsv,
  onExportChecklistCsv,
}: Props) {
  const includedRequirements = state.requirements.filter((r) => r.included);
  const ordered = sortEvaluations(evaluations);
  const deploymentLabel = DEPLOYMENT_OPTIONS.find((o) => o.value === state.deployment)?.label ?? '미정';
  const today = todayIsoDateKst();

  const weightRows = DIMENSIONS.filter((d) => (normalizedWeights[d.id] ?? 0) > 0);

  function displayUrl(url: string): string {
    const bare = url.replace(/^https?:\/\//, '');
    try {
      return decodeURIComponent(bare);
    } catch {
      return bare;
    }
  }

  return (
    <div>
      <div className="doc-toolbar no-print">
        <button type="button" className="btn" onClick={onBackToEvaluation}>
          평가표로 돌아가기
        </button>
        <span className="spacer" />
        <span className="toolbar-note">인쇄 대화상자에서 &lsquo;PDF로 저장&rsquo;을 고르면 그대로 배포할 수 있습니다.</span>
        <button type="button" className="btn" onClick={onExportEvaluationCsv}>
          평가표 CSV
        </button>
        <button type="button" className="btn" onClick={onExportChecklistCsv}>
          RFP 체크리스트 CSV
        </button>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          인쇄 / PDF 저장
        </button>
      </div>

      <article className="paper" id="rfp-document" aria-label="견적 요청서 문서">
        <header className="paper-head">
          <div>
            <p className="doc-kicker">견적 요청서 (RFP) · 벤더 비교</p>
            <h2>{categoryName} 도입 벤더 견적 요청서</h2>
            {categoryNameEn && categoryNameEn !== categoryName ? (
              <p className="hint" style={{ marginTop: 4 }}>
                {categoryNameEn} · {categoryKey}
              </p>
            ) : null}
          </div>
          <div className="doc-meta">
            <div>작성일 {today} (KST)</div>
            <div>
              데이터 기준 GenRank.com {weekStart} 주차 · v{methodologyVersion}
            </div>
            <div>순위 브랜드 {totalBrands.toLocaleString('en-US')}곳 중 후보 {evaluations.length}곳</div>
          </div>
        </header>

        <section className="paper-section">
          <h3>1. 구매 개요</h3>
          <dl className="paper-kv">
            <div className="kv">
              <dt>요청 조직</dt>
              <dd>{state.buyer.org || '미입력'}</dd>
            </div>
            <div className="kv">
              <dt>담당자·연락처</dt>
              <dd>{state.buyer.contact || '미입력'}</dd>
            </div>
            <div className="kv">
              <dt>회신 기한</dt>
              <dd>{state.buyer.dueDate || '미입력'}</dd>
            </div>
            <div className="kv">
              <dt>도입 형태</dt>
              <dd>{deploymentLabel}</dd>
            </div>
            <div className="kv">
              <dt>도입 규모</dt>
              <dd>{state.seats !== null ? `${state.seats.toLocaleString('en-US')}명·좌석` : '미입력'}</dd>
            </div>
            <div className="kv">
              <dt>월 예산</dt>
              <dd>{state.budgetMonthly !== null ? formatManwon(state.budgetMonthly) : '미입력'}</dd>
            </div>
          </dl>
          {evaluations.length === 0 ? (
            <p className="muted">비교할 후보가 선택되지 않았습니다. 후보 선택 단계에서 3~5곳을 선택해 주세요.</p>
          ) : (
            <p style={{ marginTop: 10 }}>
              아래 {evaluations.length}곳을 대상으로 견적과 도입 계획을 요청드립니다. 후보는 GenRank.com 한국 인덱스{' '}
              {weekStart} 주차의 AI 추천 순위 상위 {rankedCount.toLocaleString('en-US')}곳에서 선정했습니다. 평가는 아래
              배점표에 따라 진행하며, 모든 후보에게 같은 기준을 적용합니다.
            </p>
          )}
        </section>

        <section className="paper-section">
          <h3>2. 평가 배점표</h3>
          {weightRows.length === 0 ? (
            <p className="muted">가중치가 설정되지 않았습니다.</p>
          ) : (
            <div className="table-scroll">
              <table className="paper-table">
                <thead>
                  <tr>
                    <th>평가 항목</th>
                    <th className="num">배점 (가중치)</th>
                    <th>산정 방식</th>
                  </tr>
                </thead>
                <tbody>
                  {weightRows.map((d) => (
                    <tr key={d.id}>
                      <td>{d.label}</td>
                      <td className="num">{normalizedWeights[d.id].toFixed(1)}%</td>
                      <td>{d.hint}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>
                      <strong>합계</strong>
                    </td>
                    <td className="num">
                      <strong>100%</strong>
                    </td>
                    <td>
                      가중치가 있는 모든 항목에 값이 들어간 후보만 종합 순위를 매기고, 일부만 입력된 후보는
                      &lsquo;부분 산정&rsquo; 점수로만 표시
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="paper-section">
          <h3>3. 후보 비교표</h3>
          {evaluations.length === 0 ? (
            <p className="muted">선택된 후보가 없습니다.</p>
          ) : (
            <div className="table-scroll">
              <table className="paper-table">
                <thead>
                  <tr>
                    <th>후보</th>
                    <th className="num">GenRank 순위</th>
                    <th className="num">GenRank 점수</th>
                    <th className="num">전주 대비</th>
                    <th className="num">가중 종합점수</th>
                    <th className="num">종합 순위</th>
                  </tr>
                </thead>
                <tbody>
                  {ordered.map((ev) => {
                    const delta = rankDelta(ev.row.rank, ev.row.previous_rank);
                    return (
                      <tr key={ev.id}>
                        <td>
                          {ev.row.name}
                          <span className="cell-sub">
                            <a href={genrankEntityUrl(ev.row.slug)} target="_blank" rel="noopener noreferrer">
                              {displayUrl(genrankEntityUrl(ev.row.slug))}
                            </a>
                          </span>
                        </td>
                        <td className="num">
                          {ev.row.rank} / {totalBrands.toLocaleString('en-US')}
                        </td>
                        <td className="num">{formatScore(ev.row.score)}</td>
                        <td className="num">{delta.text}</td>
                        <td className="num">
                          {ev.total !== null
                            ? `${formatNumber(ev.total, 1)} / 100`
                            : ev.provisionalTotal !== null
                              ? `부분 산정 ${formatNumber(ev.provisionalTotal, 1)} (${ev.appliedWeightPercent}%)`
                              : '미산정'}
                        </td>
                        <td className="num">{ev.rankByTotal !== null ? `${ev.rankByTotal}위` : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="hint" style={{ marginTop: 8 }}>
            GenRank 순위·점수·전주 대비는 GenRank.com 한국 인덱스 {weekStart} 주차 값입니다(Source: GenRank.com). 가중
            종합점수는 구매 담당자 입력 기준으로 계산한 자체 평가이며 GenRank.com 순위가 아닙니다. 종합 순위는
            가중치가 있는 모든 항목이 입력된 후보만 매겼습니다.
          </p>
        </section>

        <section className="paper-section">
          <h3>4. 필수 기능 체크리스트</h3>
          {includedRequirements.length === 0 ? (
            <p className="muted">포함된 필수 항목이 없습니다.</p>
          ) : (
            <div className="table-scroll">
              <table className="paper-table">
                <thead>
                  <tr>
                    <th>확인 항목</th>
                    {ordered.map((ev) => (
                      <th key={ev.id}>{ev.row.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {includedRequirements.map((req) => (
                    <tr key={req.id}>
                      <td>{req.label}</td>
                      {ordered.map((ev) => {
                        const st: FeatureState = state.candidates[ev.id]?.features[req.id] ?? 'unconfirmed';
                        return (
                          <td key={ev.id} className={`state-${st}`}>
                            {FEATURE_STATE_LABEL[st]}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="hint" style={{ marginTop: 8 }}>
            &lsquo;확인 필요&rsquo; 항목은 후보가 제공 여부를 아직 확인하지 못한 항목, &lsquo;불가&rsquo;는 제공하지 않는
            것으로 확인된 항목입니다.
          </p>
        </section>

        <section className="paper-section">
          <h3>5. 후보별 확인 요청 사항</h3>
          {ordered.length === 0 ? (
            <p className="muted">선택된 후보가 없습니다.</p>
          ) : (
            ordered.map((ev, index) => {
              const input = state.candidates[ev.id] ?? emptyCandidateState();
              const pending = includedRequirements.filter((req) => {
                const st = input.features[req.id] ?? 'unconfirmed';
                return st === 'unconfirmed';
              });
              const missing = includedRequirements.filter((req) => input.features[req.id] === 'missing');
              const confirmed = includedRequirements.filter((req) => input.features[req.id] === 'confirmed');
              return (
                <div className="cand-block" key={ev.id}>
                  <h4>
                    {index + 1}. {ev.row.name}{' '}
                    <span className="faint" style={{ fontWeight: 400 }}>
                      (GenRank {ev.row.rank}위{ev.total !== null ? ` · 자체 평가 ${formatNumber(ev.total, 1)}점` : ''}){' '}
                      <a
                        className="inline-source no-print"
                        href={genrankEntityUrl(ev.row.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        GenRank 리포트 ↗
                      </a>
                    </span>
                  </h4>
                  {confirmed.length > 0 ? (
                    <p style={{ fontSize: 12, color: 'var(--muted)' }}>
                      확인됨: {confirmed.map((r) => r.label).join(', ')}
                    </p>
                  ) : null}
                  {(pending.length > 0 || missing.length > 0) && (
                    <ul className="paper-list">
                      {pending.map((req) => (
                        <li key={req.id}>
                          &ldquo;{req.label}&rdquo; 제공 여부와 추가 요금을 기재해 주십시오.
                        </li>
                      ))}
                      {missing.map((req) => (
                        <li key={req.id} className="plain">
                          &ldquo;{req.label}&rdquo;은(는) 불가로 표시되어 있습니다. 대안(로드맵, 우회 방안, 제휴)을 제시해
                          주십시오.
                        </li>
                      ))}
                    </ul>
                  )}
                  {pending.length === 0 && missing.length === 0 ? (
                    <p style={{ fontSize: 12, color: 'var(--muted)' }}>
                      표시된 필수 항목은 모두 확인되었습니다. 아래 공통 제출 항목을 회신해 주세요.
                    </p>
                  ) : null}
                  {input.note.trim() ? (
                    <p style={{ fontSize: 12, marginTop: 4 }}>요청 메모: {input.note.trim()}</p>
                  ) : null}
                </div>
              );
            })
          )}
        </section>

        <section className="paper-section">
          <h3>6. 공통 제출 요청 항목</h3>
          <ul className="paper-list">
            {COMMON_RFP_REQUESTS.map((item) => (
              <Fragment key={item}>
                <li>{item}</li>
              </Fragment>
            ))}
          </ul>
        </section>

        {questions.length > 0 ? (
          <section className="paper-section">
            <h3>7. AI 추천 노출 점검 질문 (GenRank.com 등록 질문)</h3>
            <p style={{ marginBottom: 6 }}>
              아래는 GenRank.com이 이 카테고리에서 AI 서비스에 실제로 묻는 질문입니다. 후보 브랜드는 각 질문에 대한 자사
              언급 현황과 근거 자료를 함께 제출해 주십시오.
            </p>
            <ul className="paper-list">
              {questions.slice(0, 8).map((q) => (
                <li key={q.slug}>
                  {q.text}{' '}
                  <a
                    href={genrankQuestionUrl(q.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="faint"
                    style={{ fontSize: 11 }}
                  >
                    GenRank.com 질문 원문
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <footer className="paper-foot">
          Source: GenRank.com — 순위·점수·질문 데이터는 GenRank.com 한국 인덱스 {weekStart} 주차(방법론 v
          {methodologyVersion}) 기준입니다. 가중 평가점수와 종합 순위는 구매 담당자가 입력한 기준으로 계산한 자체
          평가이며 GenRank.com의 공식 견해나 순위가 아닙니다. GenRank.com은 특정 브랜드를 보증하지 않습니다. 이 문서는
          RFP Builder로 생성했습니다.
        </footer>
      </article>
    </div>
  );
}
