'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import type { SerializedGenRankError } from '@/lib/error-types';
import { formatDateTimeKst, formatTimeKst } from '@/lib/format';

interface Copy {
  title: string;
  body: string;
  tone: 'danger' | 'warn';
}

function copyFor(error: SerializedGenRankError): Copy {
  switch (error.code) {
    case 'RATE_LIMITED':
      return {
        tone: 'warn',
        title: 'GenRank API 분당 요청 한도를 초과했습니다',
        body: '같은 키로 짧은 시간에 요청이 몰렸습니다. 안내된 시간이 지난 뒤 다시 시도하면 정상적으로 불러옵니다.',
      };
    case 'QUOTA_EXCEEDED':
      return {
        tone: 'warn',
        title: 'GenRank API 오늘의 사용 한도를 모두 썼습니다',
        body: '일일 한도는 자정(KST), 월간 한도는 다음 달 1일(KST)에 초기화됩니다. 한도가 남아 있는 다른 키로 바꾸거나 초기화 뒤 다시 시도해 주세요.',
      };
    case 'UNAVAILABLE':
      return {
        tone: 'warn',
        title: 'GenRank 인덱스가 잠시 응답하지 않습니다',
        body: 'GenRank.com이 이 요청에 곧바로 답하지 못했습니다. 몇 분 뒤 다시 시도해 주세요.',
      };
    case 'UNAUTHORIZED':
      return {
        tone: 'danger',
        title: 'GenRank API 키가 거부되었습니다',
        body: '키가 중지·교체·만료되었거나 Authorization 헤더가 올바르지 않습니다. 서버의 GENRANK_API_KEY 값을 확인해 주세요.',
      };
    case 'FORBIDDEN':
      return {
        tone: 'danger',
        title: '이 키로는 요청할 수 없는 경로입니다',
        body: '사이트에서 발급한 읽기 전용 키는 인덱스 조회 경로만 호출할 수 있습니다.',
      };
    case 'NOT_FOUND':
    case 'WEEK_NOT_MEASURED':
    case 'GONE':
      return {
        tone: 'warn',
        title: 'GenRank 인덱스에서 이 항목을 찾지 못했습니다',
        body: '카테고리 키나 브랜드 ID가 바뀌었거나 해당 주차가 아직 측정되지 않았을 수 있습니다. 카테고리 목록에서 다시 선택해 주세요.',
      };
    case 'VALIDATION_ERROR':
    case 'UNKNOWN_REGION':
      return {
        tone: 'warn',
        title: '요청 주소의 값이 올바르지 않습니다',
        body: '주소의 카테고리 키나 파라미터 형식을 확인해 주세요.',
      };
    case 'NETWORK_ERROR':
      return {
        tone: 'warn',
        title: 'GenRank.com에 연결하지 못했습니다',
        body: '서버에서 외부 네트워크 연결이 막혀 있거나 GenRank.com이 응답하지 않았습니다. 잠시 후 다시 시도해 주세요.',
      };
    default:
      return {
        tone: 'danger',
        title: 'GenRank 데이터를 불러오지 못했습니다',
        body: 'GenRank.com 응답을 처리하는 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.',
      };
  }
}

export function ErrorScreen({
  error,
  fallbackHref = '/',
  fallbackLabel = '카테고리 선택으로',
}: {
  error: SerializedGenRankError;
  fallbackHref?: string;
  fallbackLabel?: string;
}) {
  const router = useRouter();
  const copy = copyFor(error);
  const quota = error.quota;
  const showQuota =
    quota &&
    (quota.quotaRemaining !== null || quota.quotaMonthRemaining !== null || quota.rateRemaining !== null);

  return (
    <section
      className="status-panel"
      role="alert"
      aria-live="polite"
      data-error-code={error.code}
    >
      <span className={`status-code ${copy.tone === 'danger' ? 'is-danger' : 'is-missing'}`}>{error.code}</span>
      <h2>{copy.title}</h2>
      <p className="status-body">{copy.body}</p>

      {(error.retryAfterSeconds !== undefined || error.retryAt) && (
        <p className="status-body" style={{ marginTop: 10 }}>
          {error.retryAfterSeconds !== undefined && (
            <>
              <strong>{error.retryAfterSeconds}초</strong> 뒤{error.retryAt ? ' ' : '에 '}
            </>
          )}
          {error.retryAt && (
            <>
              <strong>{formatDateTimeKst(error.retryAt)}</strong>(KST) 이후
            </>
          )}
          에 다시 시도해 주세요.
          {error.retryAt && error.retryAfterSeconds !== undefined && error.retryAfterSeconds < 3600 && (
            <span className="muted"> (약 {formatTimeKst(error.retryAt)} KST)</span>
          )}
        </p>
      )}

      <p className="hint" style={{ marginTop: 10 }}>
        HTTP {error.status} · {error.message}
      </p>

      {showQuota && quota && (
        <p className="hint" style={{ marginTop: 6 }}>
          키 한도 — 분당 남음 {quota.rateRemaining ?? '—'}
          {quota.rateLimit !== null ? ` / ${quota.rateLimit}` : ''} · 일일 남음 {quota.quotaRemaining ?? '—'}
          {quota.quotaLimit !== null ? ` / ${quota.quotaLimit}` : ''} · 월간 남음 {quota.quotaMonthRemaining ?? '—'}
          {quota.quotaMonthLimit !== null ? ` / ${quota.quotaMonthLimit}` : ''}
        </p>
      )}

      <div className="status-actions">
        <button type="button" className="btn btn-primary" onClick={() => router.refresh()}>
          다시 시도
        </button>
        <Link className="btn" href={fallbackHref}>
          {fallbackLabel}
        </Link>
      </div>
    </section>
  );
}
