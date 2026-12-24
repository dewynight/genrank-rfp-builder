import { buildCsv, type CsvCell } from '@/lib/csv';
import { FEATURE_STATE_LABEL, type BuilderState, type CandidateEvaluation } from '@/lib/scoring';
import { COMMON_RFP_REQUESTS, DEPLOYMENT_OPTIONS, DIMENSIONS, type DimensionId } from '@/lib/presets';
import { genrankEntityUrl } from '@/lib/urls';
import { rankDelta, todayIsoDateKst } from '@/lib/format';

export interface CsvContext {
  categoryKey: string;
  categoryName: string;
  weekStart: string;
  methodologyVersion: string;
  state: BuilderState;
  evaluations: CandidateEvaluation[];
  normalizedWeights: Record<DimensionId, number>;
}

function deploymentLabel(value: BuilderState['deployment']): string {
  return DEPLOYMENT_OPTIONS.find((o) => o.value === value)?.label ?? '미정';
}

function orderedEvaluations(evaluations: CandidateEvaluation[]): CandidateEvaluation[] {
  return evaluations.slice().sort((a, b) => {
    const at = a.total;
    const bt = b.total;
    if (at === null && bt === null) return a.row.rank - b.row.rank;
    if (at === null) return 1;
    if (bt === null) return -1;
    return bt - at;
  });
}

export function buildEvaluationCsv(ctx: CsvContext): string {
  const { state, evaluations, normalizedWeights } = ctx;
  const rows: CsvCell[][] = [];

  rows.push(['RFP Builder — 벤더 비교 평가표']);
  rows.push(['데이터 출처', 'Source: GenRank.com']);
  rows.push(['카테고리', `${ctx.categoryName} (${ctx.categoryKey})`]);
  rows.push(['GenRank 기준', `한국 인덱스 ${ctx.weekStart} 주차 · 방법론 v${ctx.methodologyVersion}`]);
  rows.push(['작성일(KST)', todayIsoDateKst()]);
  rows.push(['요청 조직', state.buyer.org || '미입력']);
  rows.push(['담당자', state.buyer.contact || '미입력']);
  rows.push(['회신 기한', state.buyer.dueDate || '미입력']);
  rows.push(['월 예산(만원)', state.budgetMonthly ?? '미입력']);
  rows.push(['도입 규모(사용자·좌석)', state.seats ?? '미입력']);
  rows.push(['도입 형태', deploymentLabel(state.deployment)]);
  rows.push([
    '평가 가중치(%)',
    ...DIMENSIONS.map((d) => `${d.label}: ${normalizedWeights[d.id].toFixed(1)}%`),
  ]);
  rows.push([
    '비고',
    '가중 종합점수는 구매 담당자가 입력한 기준으로 계산한 자체 평가이며 GenRank.com의 순위가 아닙니다. GenRank 순위·점수만 GenRank.com 데이터입니다.',
  ]);
  rows.push([]);
  rows.push([
    '후보',
    'GenRank 순위',
    'GenRank 점수',
    '전주 순위',
    '전주 대비',
    'AI 노출 점수(최고=100)',
    '예상 연간 비용(만원)',
    '예산 적합도',
    '필수 기능 확인됨',
    '필수 기능 확인 필요',
    '필수 기능 불가',
    '기능 충족도',
    '도입·운영 편의(1~5)',
    '지원·안정성(1~5)',
    '가중 종합점수(100)',
    '산정 상태',
    '잠정 점수(미완료 시)',
    '종합 순위',
    '반영 가중치(%)',
    '미입력 항목',
    '메모',
    'GenRank 원문',
  ]);

  for (const ev of orderedEvaluations(evaluations)) {
    const input = state.candidates[ev.id];
    const delta = rankDelta(ev.row.rank, ev.row.previous_rank);
    rows.push([
      ev.row.name,
      ev.row.rank,
      ev.row.score,
      ev.row.previous_rank ?? '신규',
      delta.text,
      ev.scores.exposure ?? '',
      input?.costAnnual ?? '',
      ev.scores.budget ?? '',
      ev.featureCounts.confirmed,
      ev.featureCounts.unconfirmed,
      ev.featureCounts.missing,
      ev.scores.fit ?? '',
      input?.ease ?? '',
      input?.support ?? '',
      ev.total ?? '',
      ev.total !== null ? '완료' : ev.provisionalTotal !== null ? '미완료' : '입력 없음',
      ev.provisionalTotal ?? '',
      ev.rankByTotal ?? '',
      ev.appliedWeightPercent,
      ev.missing.map((m) => DIMENSIONS.find((d) => d.id === m)?.label ?? m).join(' · '),
      input?.note ?? '',
      genrankEntityUrl(ev.row.slug),
    ]);
  }

  return buildCsv(rows);
}

export function buildChecklistCsv(ctx: CsvContext): string {
  const { state, evaluations } = ctx;
  const included = state.requirements.filter((r) => r.included);
  const candidates = evaluations;
  const rows: CsvCell[][] = [];

  rows.push(['RFP 체크리스트 — 확인 항목 × 후보']);
  rows.push(['데이터 출처', 'Source: GenRank.com']);
  rows.push(['카테고리', `${ctx.categoryName} (${ctx.categoryKey})`]);
  rows.push(['GenRank 기준', `한국 인덱스 ${ctx.weekStart} 주차 · 방법론 v${ctx.methodologyVersion}`]);
  rows.push(['작성일(KST)', todayIsoDateKst()]);
  rows.push([]);

  rows.push(['확인 항목', ...candidates.map((c) => `${c.row.name} (GenRank ${c.row.rank}위)`), '요청 문구']);
  for (const req of included) {
    const cells: CsvCell[] = candidates.map((c) => {
      const st = state.candidates[c.id]?.features[req.id] ?? 'unconfirmed';
      return FEATURE_STATE_LABEL[st];
    });
    const needs: string[] = [];
    for (const c of candidates) {
      const st = state.candidates[c.id]?.features[req.id] ?? 'unconfirmed';
      if (st === 'unconfirmed') needs.push(`${c.row.name}: 제공 여부·추가 요금 확인`);
      else if (st === 'missing') needs.push(`${c.row.name}: 불가 — 대안·로드맵 제시 요청`);
    }
    rows.push([req.label, ...cells, needs.join(' / ')]);
  }

  rows.push([]);
  rows.push(['공통 제출 요청 항목']);
  for (const item of COMMON_RFP_REQUESTS) rows.push([item]);

  return buildCsv(rows);
}
