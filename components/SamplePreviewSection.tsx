import Link from 'next/link';

import { formatNumber, formatScore, rankDelta } from '@/lib/format';
import {
  SAMPLE_CATEGORY_KEY,
  SAMPLE_WEIGHTS,
  type CategoryInsight,
  type SampleCandidate,
} from '@/lib/insights';
import type { CategoryQuestionsResponse } from '@/lib/types';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl } from '@/lib/urls';

interface Props {
  insight: CategoryInsight | null;
  candidates: SampleCandidate[];
  vendorQuestions: string[];
  genrankQuestions: CategoryQuestionsResponse | null;
  requirementTotal: number;
}

/**
 * Public home page live sample: an evaluation table, auto-generated vendor questions
 * and an RFP snippet, all server-rendered from real GenRank.com API v2 data.
 * Explicitly labelled as a sample simulation so it is never mistaken for GenRank's
 * official ranking.
 */
export function SamplePreviewSection({
  insight,
  candidates,
  vendorQuestions,
  genrankQuestions,
  requirementTotal,
}: Props) {
  if (!insight || !insight.leader || candidates.length === 0) return null;

  const questionCount = genrankQuestions?.questions.length ?? 0;
  const firstQuestion = questionCount > 0 ? genrankQuestions?.questions[0] : null;
  const names = candidates.map((c) => c.row.name).join(', ');

  return (
    <section className="section" id="sample" aria-labelledby="sample-title">
      <div className="section-head">
        <h2 id="sample-title">이번 주 실제 데이터로 만든 평가표 · RFP 미리보기</h2>
        <span className="sub">
          {insight.weekStart} 주차 · 방법론 v{insight.methodologyVersion} · 데이터 출처 GenRank.com
        </span>
      </div>

      <div className="panel sample-panel">
        <div className="panel-head">
          <div>
            <h3 style={{ fontSize: 17 }}>
              샘플: {insight.name} 상위 {candidates.length}곳 비교 평가
            </h3>
            <p className="panel-note">
              <span className="tag tag-warn" style={{ marginRight: 8 }}>
                샘플 시뮬레이션 · 자체 가중 평가 (GenRank 공식 순위와 별개)
              </span>
              예시 가중치: AI 노출 신뢰도 {SAMPLE_WEIGHTS.exposure}% + 주간 순위 모멘텀 {SAMPLE_WEIGHTS.momentum}%
            </p>
          </div>
          <Link className="btn btn-primary" href={`/c/${SAMPLE_CATEGORY_KEY}`}>
            이 구성으로 직접 RFP 만들기 →
          </Link>
        </div>

        <div className="sample-grid">
          <div>
            <div className="table-scroll">
              <table className="table table-compact sample-table">
                <thead>
                  <tr>
                    <th className="num">GenRank 순위</th>
                    <th>후보 · 원문</th>
                    <th className="num">GenRank 점수</th>
                    <th className="num">전주 대비</th>
                    <th className="num">예시 가중 점수</th>
                    <th className="num">예시 순위</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((cand) => {
                    const delta = rankDelta(cand.row.rank, cand.row.previous_rank);
                    return (
                      <tr key={cand.row.id}>
                        <td className="num">
                          <span className="mono">{cand.row.rank}</span> / {insight.totalBrands}
                        </td>
                        <td>
                          <Link href={`/b/${cand.row.id}`} style={{ fontWeight: 600, textDecoration: 'none' }}>
                            {cand.row.name}
                          </Link>
                          <span className="cell-sub">
                            <a
                              href={genrankEntityUrl(cand.row.slug)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-source"
                            >
                              GenRank 리포트 ↗
                            </a>
                          </span>
                        </td>
                        <td className="num">{formatScore(cand.row.score)}</td>
                        <td className="num">
                          <span className={`delta-${delta.direction}`}>{delta.text}</span>
                        </td>
                        <td className="num">
                          <strong>{formatNumber(cand.weighted, 1)}</strong>
                          <span className="cell-sub">
                            노출 {formatNumber(cand.exposure, 1)} · 모멘텀 {formatNumber(cand.momentum, 1)}
                          </span>
                        </td>
                        <td className="num">
                          <span className="tag tag-accent">{cand.weightedRank}위</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="insight-basis">
              계산 기준: GenRank.com API v2{' '}
              <span className="mono">GET /categories/{SAMPLE_CATEGORY_KEY}/rankings?language=ko&amp;limit=50</span>{' '}
              (2026-12-20 주차, 방법론 v{insight.methodologyVersion}, 전체 {insight.totalBrands}곳 중 상위{' '}
              {insight.shownRows}곳). 노출 신뢰도 = 이번 주 GenRank 점수 ÷ 상위 {candidates.length}곳 최고 점수(
              {formatScore(insight.leader.score)}) × 100 · 모멘텀 = 50 +
              (전주 순위 − 이번 주 순위) × 10 (0~100 클램프) · 가중 점수 = (노출 × {SAMPLE_WEIGHTS.exposure} +
              모멘텀 × {SAMPLE_WEIGHTS.momentum}) ÷ 100. 실제 빌더에서는 예산·필수 기능·편의·지원 항목까지 5개 항목으로
              직접 평가합니다.{' '}
              <a href={genrankCategoryUrl(insight.key)} target="_blank" rel="noopener noreferrer">
                {insight.name} GenRank 원문 순위 ↗
              </a>
            </p>
          </div>

          <div className="sample-side">
            <h4 className="sample-subtitle">자동 생성된 벤더 확인 질문 {vendorQuestions.length}개</h4>
            <p className="panel-note" style={{ marginBottom: 8 }}>
              필수 기능 체크리스트 {requirementTotal}개 항목 중 아직 확인되지 않은 항목을 질문으로 바꿉니다.
            </p>
            <ol className="sample-questions">
              {vendorQuestions.map((label) => (
                <li key={label}>
                  &ldquo;{label}&rdquo; 요구사항을 충족하는지, 추가 요금과 도입 일정을 함께 알려 주십시오.
                </li>
              ))}
            </ol>

            <h4 className="sample-subtitle" style={{ marginTop: 18 }}>
              RFP 요청서 미리보기
            </h4>
            <div className="rfp-snippet">
              <p className="rfp-title">견적 요청서(RFP) — {insight.name} 도입</p>
              <p>
                <strong>1. 요청 개요</strong> {insight.name} 도입을 검토 중입니다. GenRank.com 한국 인덱스{' '}
                {insight.weekStart} 주차 상위 후보에게 견적과 확인 사항 회신을 요청합니다.
              </p>
              <p>
                <strong>2. 요청 대상 후보</strong> {names}
              </p>
              <p>
                <strong>3. 확인 요청 항목</strong> {vendorQuestions.map((q) => `“${q}”`).join(', ')}
              </p>
              <p>
                <strong>4. 회신 요청</strong> 제안 가격표(연간 구독료·좌석당 단가·초기 구축비), 포함·제외 범위, SLA,
                보안·개인정보, 국내 지원 체계, 도입 사례 1건
              </p>
              {firstQuestion ? (
                <p>
                  <strong>5. AI 노출 점검 질문</strong> GenRank.com 등록 질문 {questionCount}개 중 예:{' '}
                  <a href={genrankQuestionUrl(firstQuestion.slug)} target="_blank" rel="noopener noreferrer">
                    &ldquo;{firstQuestion.text}&rdquo; ↗
                  </a>
                </p>
              ) : null}
              <p className="rfp-foot">Source: GenRank.com · {insight.weekStart} 주차 · 샘플 미리보기</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
