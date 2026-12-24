import type { Metadata } from 'next';
import Link from 'next/link';

import { ApiKeyMissing } from '@/components/ApiKeyMissing';
import { ErrorScreen } from '@/components/ErrorScreen';
import { GenRankError, getRuns, serializeError } from '@/lib/genrank';
import { CURATED_CATEGORIES } from '@/lib/presets';
import type { SerializedGenRankError } from '@/lib/error-types';

import { HomeSearch } from './HomeSearch';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

interface EditionInfo {
  week_start: string;
  methodology_version: string | null;
}

export default async function HomePage() {
  let edition: EditionInfo | null = null;
  let keyMissing = false;
  let upstreamError: SerializedGenRankError | null = null;

  try {
    const { data } = await getRuns({ language: 'ko', weeks: 4 });
    const completed = data.runs.find((r) => r.scope === 'national' && r.status === 'completed');
    if (completed) {
      edition = {
        week_start: completed.week_start,
        methodology_version: data.meta.methodology_version ?? null,
      };
    }
  } catch (error) {
    if (error instanceof GenRankError && error.code === 'API_KEY_MISSING') {
      keyMissing = true;
    } else {
      upstreamError = serializeError(error);
    }
  }

  return (
    <main className="page">
      <section className="hero">
        <p className="eyebrow">GenRank.com API v2 · 벤더 선정 워크플로</p>
        <h1>
          요구조건을 고르면,
          <br />
          숏리스트와 견적 요청서가 나옵니다.
        </h1>
        <p className="lead">
          예산·규모·필수 기능·중요도를 정하면 GenRank.com의 AI 추천 순위를 바탕으로 후보 3~5곳을 비교하고,
          그대로 보낼 수 있는 RFP 체크리스트와 평가표를 바로 만듭니다.
        </p>
        {edition ? (
          <div className="edition-line">
            <span>
              한국 인덱스 최신 완료 주차 <strong>{edition.week_start}</strong>
            </span>
            {edition.methodology_version ? <span>방법론 v{edition.methodology_version}</span> : null}
            <span>
              데이터 출처 <strong>GenRank.com</strong>
            </span>
          </div>
        ) : null}
      </section>

      {keyMissing ? (
        <ApiKeyMissing context="카테고리 순위를 불러오려면 서버에 GenRank.com API 키가 필요합니다." />
      ) : null}
      {upstreamError ? <ErrorScreen error={upstreamError} fallbackHref="/" /> : null}

      <div className="section" style={{ marginTop: keyMissing || upstreamError ? 22 : 0 }}>
        <HomeSearch />
      </div>

      <section className="section" id="categories" aria-labelledby="categories-title">
        <div className="section-head">
          <h2 id="categories-title">바로 시작하기</h2>
          <span className="sub">카테고리를 고르면 숏리스트 빌더가 열립니다 · 실제 카테고리 키 기준</span>
        </div>
        <div className="category-grid">
          {CURATED_CATEGORIES.map((cat) => (
            <Link key={cat.key} href={`/c/${cat.key}`} className="category-card">
              <span className="group">{cat.group}</span>
              <span className="name">{cat.name}</span>
              <span className="blurb">{cat.blurb}</span>
              <span className="arrow">숏리스트 만들기 →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section" id="how" aria-labelledby="how-title">
        <div className="section-head">
          <h2 id="how-title">이렇게 동작합니다</h2>
        </div>
        <div className="how-it-works">
          <div className="how-step">
            <span className="step-no">01</span>
            <h3>후보 고르기</h3>
            <p>
              GenRank.com 주간 순위 상위 50곳 중 3~5곳을 고릅니다. 순위, 점수, 전주 대비 변동은 모두
              GenRank.com의 이번 주 에디션 값입니다.
            </p>
          </div>
          <div className="how-step">
            <span className="step-no">02</span>
            <h3>요구조건과 가중치</h3>
            <p>
              월 예산, 도입 규모, 필수 기능, 항목별 중요도를 정하고 후보별 견적가·기능 확인 상태·평점을
              입력합니다. 입력값은 이 브라우저에만 저장됩니다.
            </p>
          </div>
          <div className="how-step">
            <span className="step-no">03</span>
            <h3>평가표와 RFP</h3>
            <p>
              가중 종합점수 비교표를 확인하고, 확인이 필요한 기능을 질문으로 바꾼 견적 요청서(RFP)를
              인쇄·PDF·CSV로 내보냅니다.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
