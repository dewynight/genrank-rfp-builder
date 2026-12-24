'use client';

import { useState } from 'react';

import { formatManwon } from '@/lib/format';
import {
  DEFAULT_WEIGHTS,
  DEPLOYMENT_OPTIONS,
  DIMENSIONS,
  type DeploymentValue,
  type DimensionId,
} from '@/lib/presets';
import type { BuilderState } from '@/lib/scoring';

interface Props {
  state: BuilderState;
  normalizedWeights: Record<DimensionId, number>;
  onUpdate: (mutator: (prev: BuilderState) => BuilderState) => void;
  onResetWeights: () => void;
  onNext: () => void;
}

function parseOptionalNumber(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.]/g, '');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parseIntOrNull(raw: string): number | null {
  const n = parseOptionalNumber(raw);
  return n === null ? null : Math.max(0, Math.round(n));
}

export function RequirementsPanel({ state, normalizedWeights, onUpdate, onResetWeights, onNext }: Props) {
  const [newReq, setNewReq] = useState('');
  const weightSum = (Object.keys(DEFAULT_WEIGHTS) as DimensionId[]).reduce(
    (sum, id) => sum + Math.max(0, state.weights[id] ?? 0),
    0,
  );

  function addRequirement() {
    const label = newReq.trim().slice(0, 80);
    if (!label) return;
    const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    onUpdate((prev) => ({
      ...prev,
      requirements: [...prev.requirements, { id, label, included: true }],
    }));
    setNewReq('');
  }

  return (
    <div className="builder-grid">
      <div className="builder-stack">
        <section className="panel" aria-labelledby="buyer-title">
          <div className="panel-head">
            <div>
              <h3 id="buyer-title">도입 조건</h3>
              <p className="panel-note">RFP 문서의 표지와 예산 적합도 계산에 쓰입니다. 비워 두어도 평가표는 동작합니다.</p>
            </div>
          </div>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="buyer-org">요청 조직</label>
              <input
                id="buyer-org"
                className="input"
                type="text"
                placeholder="예: 한빛물산 구매팀"
                value={state.buyer.org}
                maxLength={80}
                onChange={(e) =>
                  onUpdate((prev) => ({ ...prev, buyer: { ...prev.buyer, org: e.target.value } }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor="buyer-contact">담당자·연락처</label>
              <input
                id="buyer-contact"
                className="input"
                type="text"
                placeholder="예: 구매팀 김OO / 010-0000-0000"
                value={state.buyer.contact}
                maxLength={100}
                onChange={(e) =>
                  onUpdate((prev) => ({ ...prev, buyer: { ...prev.buyer, contact: e.target.value } }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor="buyer-due">회신 기한</label>
              <input
                id="buyer-due"
                className="input"
                type="date"
                value={state.buyer.dueDate}
                onChange={(e) =>
                  onUpdate((prev) => ({ ...prev, buyer: { ...prev.buyer, dueDate: e.target.value } }))
                }
              />
            </div>
            <div className="field">
              <label htmlFor="deployment">도입 형태</label>
              <select
                id="deployment"
                className="select"
                value={state.deployment}
                onChange={(e) =>
                  onUpdate((prev) => ({ ...prev, deployment: e.target.value as DeploymentValue }))
                }
              >
                <option value="">미정</option>
                {DEPLOYMENT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="budget">월 예산</label>
              <div className="input-group">
                <input
                  id="budget"
                  className="input"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  placeholder="예: 100"
                  value={state.budgetMonthly ?? ''}
                  onChange={(e) =>
                    onUpdate((prev) => ({ ...prev, budgetMonthly: parseIntOrNull(e.target.value) }))
                  }
                />
                <span className="unit">만원 / 월</span>
              </div>
              <span className="hint">
                {state.budgetMonthly
                  ? `연간 ${formatManwon(state.budgetMonthly * 12)} 기준으로 견적가와 비교합니다.`
                  : '연간 견적가를 12개월로 나눠 비교합니다.'}
              </span>
            </div>
            <div className="field">
              <label htmlFor="seats">도입 규모(사용자·좌석)</label>
              <div className="input-group">
                <input
                  id="seats"
                  className="input"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  placeholder="예: 25"
                  value={state.seats ?? ''}
                  onChange={(e) =>
                    onUpdate((prev) => ({ ...prev, seats: parseIntOrNull(e.target.value) }))
                  }
                />
                <span className="unit">명 · 좌석</span>
              </div>
            </div>
          </div>
        </section>

        <section className="panel" aria-labelledby="requirements-title">
          <div className="panel-head">
            <div>
              <h3 id="requirements-title">필수 기능·확인 항목</h3>
              <p className="panel-note">
                비교 평가표의 &lsquo;필수 기능 충족도&rsquo;와 RFP 체크리스트가 이 목록을 씁니다. 체크를 끄면 평가와 문서에서
                빠집니다.
              </p>
            </div>
            <span className="tag">{state.requirements.filter((r) => r.included).length}개 포함</span>
          </div>

          <div className="req-list">
            {state.requirements.map((req) => {
              const isCustom = req.id.startsWith('custom-');
              return (
                <div className="req-item" key={req.id}>
                  <input
                    type="checkbox"
                    className="check"
                    checked={req.included}
                    onChange={(e) => {
                      const included = e.target.checked;
                      onUpdate((prev) => ({
                        ...prev,
                        requirements: prev.requirements.map((r) =>
                          r.id === req.id ? { ...r, included } : r,
                        ),
                      }));
                    }}
                    aria-label={`${req.label} 평가·RFP에 포함`}
                  />
                  <div className="req-label">
                    <input
                      type="text"
                      value={req.label}
                      maxLength={80}
                      aria-label="확인 항목 이름"
                      onChange={(e) => {
                        const label = e.target.value;
                        onUpdate((prev) => ({
                          ...prev,
                          requirements: prev.requirements.map((r) =>
                            r.id === req.id ? { ...r, label } : r,
                          ),
                        }));
                      }}
                    />
                  </div>
                  {isCustom ? (
                    <button
                      type="button"
                      className="req-remove"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          requirements: prev.requirements.filter((r) => r.id !== req.id),
                        }))
                      }
                    >
                      삭제
                    </button>
                  ) : (
                    <span className="tag">기본 항목</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="add-req-row">
            <input
              className="input input-sm"
              type="text"
              placeholder="확인할 항목 추가 (예: 국내 세금계산서 발행)"
              aria-label="새 확인 항목"
              value={newReq}
              maxLength={80}
              onChange={(e) => setNewReq(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addRequirement();
                }
              }}
            />
            <button type="button" className="btn btn-sm" onClick={addRequirement}>
              항목 추가
            </button>
          </div>
          <p className="hint" style={{ marginTop: 8 }}>
            항목 이름은 직접 고칠 수 있습니다. 기본 목록은 이 카테고리에 맞춘 요구사항 템플릿이며 GenRank.com 데이터가
            아닙니다.
          </p>
        </section>
      </div>

      <div className="builder-stack">
        <section className="panel" aria-labelledby="weights-title">
          <div className="panel-head">
            <div>
              <h3 id="weights-title">평가 가중치</h3>
              <p className="panel-note">슬라이더 값은 합계와 상관없이 비율(%)로 자동 환산됩니다.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onResetWeights}>
              기본값
            </button>
          </div>

          {weightSum <= 0 ? (
            <p className="warn-line" role="status">
              하나 이상의 항목에 가중치를 0보다 크게 설정해야 종합점수가 계산됩니다.
            </p>
          ) : null}

          <div>
            {DIMENSIONS.map((dim) => (
              <div className="weight-row" key={dim.id}>
                <div>
                  <span className="w-label">
                    {dim.label}{' '}
                    {dim.source === 'genrank' ? (
                      <span className="tag" style={{ marginLeft: 4 }}>
                        GenRank 데이터
                      </span>
                    ) : (
                      <span className="tag" style={{ marginLeft: 4 }}>
                        직접 입력
                      </span>
                    )}
                  </span>
                  <span className="w-hint">{dim.hint}</span>
                </div>
                <div className="w-range">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.max(0, state.weights[dim.id] ?? 0)}
                    aria-label={`${dim.label} 가중치`}
                    onChange={(e) => {
                      const value = Number(e.target.value);
                      onUpdate((prev) => ({
                        ...prev,
                        weights: { ...prev.weights, [dim.id]: value },
                      }));
                    }}
                  />
                </div>
                <div className="w-value">
                  <strong className="num">{normalizedWeights[dim.id].toFixed(0)}%</strong>
                </div>
              </div>
            ))}
          </div>

          <p className="disclaimer" style={{ marginTop: 12 }}>
            가중치와 후보별 입력값은 구매 담당자의 판단 기준입니다. GenRank.com은 순위·점수만 제공하며, 여기서 정한
            배점이나 가중 종합점수에 관여하지 않습니다.
          </p>
        </section>

        <section className="panel panel-tight">
          <p className="panel-note">
            <strong style={{ color: 'var(--ink)' }}>기본 가중치 (합계 100)</strong>
            <br />
            AI 노출 30 · 예산 20 · 기능 30 · 편의 10 · 지원 10. AI 노출을 낮추면 GenRank 순위보다 가격과 기능이
            결과에 더 크게 반영됩니다.
          </p>
        </section>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={onNext}>
            다음: 비교 평가표
          </button>
        </div>
      </div>
    </div>
  );
}
