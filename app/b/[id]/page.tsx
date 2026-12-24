import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ApiKeyMissing } from '@/components/ApiKeyMissing';
import { ErrorScreen } from '@/components/ErrorScreen';
import { JsonLd } from '@/components/JsonLd';
import { checkEntityIdParam } from '@/lib/entityId';
import { GenRankError, getEntityOverview, serializeError } from '@/lib/genrank';
import { buildOgUrl } from '@/lib/og';
import { siteOrigin } from '@/lib/site';
import {
  formatDateTimeKst,
  formatInt,
  formatNumber,
  formatRate,
  formatScore,
} from '@/lib/format';
import { genrankCategoryUrl, genrankEntityUrl, genrankQuestionUrl, genrankSourcesUrl } from '@/lib/urls';
import type { EntityOverviewResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

function externalUrl(value: string): string {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function bestCategory(overview: EntityOverviewResponse) {
  if (overview.categories.length === 0) return null;
  return overview.categories
    .slice()
    .sort((a, b) => a.rank - b.rank || b.score - a.score)[0];
}

function latestWeek(overview: EntityOverviewResponse): string | null {
  const national = overview.runs.find((r) => r.scope === 'national' && r.status === 'completed');
  if (national) return national.week_start;
  for (const t of overview.trend) {
    const last = t.points[t.points.length - 1];
    if (last) return last.week_start;
  }
  return overview.meta.week_start;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const raw = await params;
  const checked = checkEntityIdParam(raw.id);
  if (!checked.ok) {
    return {
      title: '브랜드 실사 프로필',
      description: 'GenRank.com AI 추천 순위와 4주 추이, 인용 출처, 사이트 크롤러 정책을 확인합니다.',
    };
  }
  const id = checked.id;
  try {
    const { data } = await getEntityOverview(id, { language: 'ko' });
    const entity = data.entity;
    const top = bestCategory(data);
    const week = latestWeek(data);
    const title = `${entity.name} — AI 추천 순위·4주 추이·크롤러 정책`;
    const topLine = top
      ? `${top.name_ko ?? top.name_en} GenRank.com ${top.rank}위/${top.total}`
      : 'GenRank.com 실사 프로필';
    const description = `${topLine} (${week} 주차). 4주 순위 추이, 함께 언급된 브랜드, 인용 출처, 사이트 AI 크롤러 정책을 확인하고 벤더 숏리스트에 추가하세요. Source: GenRank.com`;
    const og = buildOgUrl({
      kicker: 'BRAND DUE DILIGENCE',
      title: entity.name,
      sub: top
        ? `${top.name_ko ?? top.name_en} GenRank ${top.rank}위 / ${top.total} · ${week} 주차 · Source: GenRank.com`
        : `GenRank.com 실사 프로필 · ${week} 주차`,
    });
    return {
      title,
      description,
      alternates: { canonical: `/b/${entity.id}` },
      openGraph: {
        type: 'profile',
        locale: 'ko_KR',
        title,
        description,
        url: `/b/${entity.id}`,
        images: [{ url: og, width: 1200, height: 630, alt: `${entity.name} GenRank.com 실사 프로필` }],
      },
      twitter: { card: 'summary_large_image', title, description, images: [og] },
    };
  } catch {
    return {
      title: '브랜드 실사 프로필',
      description: 'GenRank.com AI 추천 순위와 4주 추이, 인용 출처, 사이트 크롤러 정책을 확인합니다.',
    };
  }
}

const CRAWLER_ORDER: Record<string, number> = { closed: 0, partial: 1, open: 2 };

function crawlerStateLabel(state: string): string {
  if (state === 'open') return '허용';
  if (state === 'closed') return '차단';
  if (state === 'partial') return '일부 차단';
  return state;
}

export default async function BrandPage({ params }: PageProps) {
  const raw = await params;
  // Reject anything that is not a UUID/slug (traversal, markup, control chars, overlong ids) with 404.
  const checked = checkEntityIdParam(raw.id);
  if (!checked.ok) notFound();
  const id = checked.id;

  try {
    const { data } = await getEntityOverview(id, { language: 'ko' });
    const entity = data.entity;
    const top = bestCategory(data);
    const week = latestWeek(data);
    const nationalRun = data.runs.find((r) => r.scope === 'national' && r.status === 'completed');
    const site = entity.site;
    const crawlers = site?.reading?.crawlers
      ? Object.entries(site.reading.crawlers).sort((a, b) => {
          const diff = (CRAWLER_ORDER[a[1]] ?? 9) - (CRAWLER_ORDER[b[1]] ?? 9);
          return diff !== 0 ? diff : a[0].localeCompare(b[0]);
        })
      : [];
    const crawlerCounts = crawlers.reduce(
      (acc, [, state]) => {
        acc[state] = (acc[state] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    const shortlistHref = top ? `/c/${top.key}?add=${encodeURIComponent(entity.id)}` : null;
    const rankedCategories = data.categories
      .slice()
      .sort((a, b) => b.mentions_4w - a.mentions_4w || a.rank - b.rank || b.score - a.score);
    const shownCategories = rankedCategories.slice(0, 10);
    const hiddenCategoryCount = rankedCategories.length - shownCategories.length;
    const shownAliases = entity.aliases.slice(0, 8);
    const hiddenAliasCount = entity.aliases.length - shownAliases.length;

    const origin = siteOrigin();
    const genrankHref = genrankEntityUrl(entity.slug || entity.id);
    const websiteHref = entity.website ? externalUrl(entity.website) : null;
    const sameAs = [genrankHref, websiteHref].filter((value): value is string => Boolean(value));
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      name: `${entity.name} — GenRank.com 실사 프로필`,
      url: `${origin}/b/${entity.id}`,
      mainEntity: {
        '@type': 'Thing',
        name: entity.name,
        description: entity.description ?? undefined,
        url: websiteHref ?? undefined,
        sameAs: sameAs.length > 0 ? sameAs : undefined,
      },
      isBasedOn: {
        '@type': 'Dataset',
        name: 'GenRank.com 한국 인덱스',
        creator: { '@type': 'Organization', name: 'GenRank.com' },
        url: genrankHref,
      },
    };

    return (
      <main className="page">
        <nav className="breadcrumb" aria-label="경로">
          <Link href="/">카테고리</Link>
          <span className="sep">/</span>
          {top ? (
            <>
              <Link href={`/c/${top.key}`}>{top.name_ko ?? top.name_en}</Link>
              <span className="sep">/</span>
            </>
          ) : null}
          <span>{entity.name}</span>
        </nav>

        <header className="profile-head">
          <div>
            <p className="eyebrow">브랜드 실사 프로필 · Source: GenRank.com</p>
            <h1>
              {entity.name}{' '}
              <a
                className="inline-source h1-source"
                href={genrankHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                GenRank 리포트 ↗
              </a>
            </h1>
            {entity.aliases.length > 0 ? (
              <p className="profile-aliases">
                다른 이름: {shownAliases.join(', ')}
                {hiddenAliasCount > 0 ? ` 외 ${hiddenAliasCount}개` : ''}
              </p>
            ) : null}
            {entity.description ? <p className="profile-desc">{entity.description}</p> : null}
            <div className="mini-facts" style={{ marginTop: 14 }}>
              {top ? (
                <span>
                  대표 카테고리{' '}
                  <strong>
                    {top.name_ko ?? top.name_en} {top.rank}위 / {formatInt(top.total)}
                  </strong>
                </span>
              ) : null}
              {entity.website ? (
                <span>
                  웹사이트{' '}
                  <a href={externalUrl(entity.website)} target="_blank" rel="noopener noreferrer">
                    {entity.website}
                  </a>
                </span>
              ) : null}
              {week ? <span>기준 주차 <strong>{week}</strong></span> : null}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {shortlistHref ? (
              <Link className="btn btn-primary" href={shortlistHref}>
                이 브랜드로 숏리스트 시작
              </Link>
            ) : null}
            <a
              className="btn"
              href={genrankHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              GenRank 리포트 ↗
            </a>
          </div>
        </header>

        <div className="stat-row">
          <div className="stat-cell">
            <div className="stat-label">4주 포함률</div>
            <div className="stat-value">{formatRate(entity.score_summary.inclusion_rate_4w)}</div>
            <div className="stat-sub">질문 답변에 이름이 나온 비율</div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">4주 언급</div>
            <div className="stat-value">{formatInt(entity.score_summary.mentions_4w)}</div>
            <div className="stat-sub">시도 {formatInt(entity.score_summary.trials_4w)}회</div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">순위 진입 질문</div>
            <div className="stat-value">{formatInt(entity.score_summary.questions)}</div>
            <div className="stat-sub">카테고리 하위 질문 포함</div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">최신 측정 주차</div>
            <div className="stat-value">{week ?? '—'}</div>
            <div className="stat-sub">
              {nationalRun
                ? `완료 ${formatDateTimeKst(nationalRun.completed_at)}`
                : '완료된 국내 실행 없음'}
            </div>
          </div>
        </div>

        <section className="section" aria-labelledby="ranked-cats-title">
          <div className="section-head">
            <h2 id="ranked-cats-title">카테고리별 순위</h2>
            <span className="sub">{week} 주차 · Source: GenRank.com</span>
          </div>
          <div className="panel" style={{ padding: '4px 18px' }}>
            {data.categories.length === 0 ? (
              <p className="panel-note" style={{ padding: '14px 0' }}>
                이번 주차에 순위가 있는 카테고리가 없습니다.
              </p>
            ) : (
              <>
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>카테고리</th>
                        <th className="num">순위</th>
                        <th className="num">GenRank 점수</th>
                        <th className="num">4주 언급</th>
                        <th className="num">질문 수</th>
                        <th>GenRank.com</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shownCategories.map((cat) => (
                        <tr key={`${cat.key}-${cat.rank}`}>
                          <td>
                            <Link href={`/c/${cat.key}`} style={{ fontWeight: 600, textDecoration: 'none' }}>
                              {cat.name_ko ?? cat.name_en}
                            </Link>
                            <span className="cell-sub">{cat.key}</span>
                          </td>
                          <td className="num">
                            <span className="mono">{cat.rank}</span> / {formatInt(cat.total)}
                          </td>
                          <td className="num">{formatScore(cat.score)}</td>
                          <td className="num">{formatInt(cat.mentions_4w)}</td>
                          <td className="num">{formatInt(cat.questions)}</td>
                          <td>
                            <a
                              className="icon-link"
                              href={genrankCategoryUrl(cat.key)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              GenRank 원문 순위 ↗
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {hiddenCategoryCount > 0 ? (
                  <p className="panel-note" style={{ padding: '10px 0 6px' }}>
                    이 브랜드는 모두 {rankedCategories.length}개 카테고리에 순위가 있습니다. 4주 언급이 많은 상위 10개만
                    표시했으며, 나머지 {hiddenCategoryCount}개는{' '}
                    <a
                      href={genrankEntityUrl(entity.slug || entity.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      GenRank.com 원문
                    </a>
                    에서 볼 수 있습니다.
                  </p>
                ) : null}
              </>
            )}
          </div>
        </section>

        <section className="section">
          <div className="two-col">
            <div className="panel" aria-labelledby="trend-title">
              <div className="panel-head">
                <h3 id="trend-title">4주 순위 추이</h3>
                <span className="panel-note">주요 카테고리 최대 3개</span>
              </div>
              {data.trend.length === 0 ? (
                <p className="panel-note">추이 데이터가 없습니다.</p>
              ) : (
                data.trend.map((t) => (
                  <div className="trend-block" key={t.category.key}>
                    <h4>
                      <Link href={`/c/${t.category.key}`} style={{ textDecoration: 'none' }}>
                        {t.category.name_ko ?? t.category.name_en}
                      </Link>
                    </h4>
                    <table className="table table-compact">
                      <thead>
                        <tr>
                          <th>주차</th>
                          <th className="num">순위</th>
                          <th className="num">전체</th>
                          <th>방법론</th>
                        </tr>
                      </thead>
                      <tbody>
                        {t.points.map((p, i) => {
                          const prev = i > 0 ? t.points[i - 1] : null;
                          const majorBreak =
                            prev && prev.methodology_version.split('.')[0] !== p.methodology_version.split('.')[0];
                          return (
                            <tr key={p.week_start}>
                              <td>
                                <span className="mono">{p.week_start}</span>
                              </td>
                              <td className="num">
                                <strong>{p.rank}</strong>
                              </td>
                              <td className="num">{formatInt(p.total)}</td>
                              <td>
                                v{p.methodology_version}
                                {majorBreak ? (
                                  <span className="tag tag-warn" style={{ marginLeft: 6 }}>
                                    기준 변경
                                  </span>
                                ) : null}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))
              )}
              <p className="disclaimer">
                주차는 일요일 00:00(KST)에 시작하는 GenRank.com 주간 에디션 기준입니다. 방법론 주 버전이 바뀐 구간은
                순위를 직접 비교하지 않도록 표시했습니다.
              </p>
            </div>

            <div className="panel" aria-labelledby="questions-title">
              <div className="panel-head">
                <h3 id="questions-title">주요 질문에서의 위치</h3>
                <span className="panel-note">4주 포함률 상위 질문</span>
              </div>
              {data.questions.length === 0 ? (
                <p className="panel-note">질문 데이터가 없습니다.</p>
              ) : (
                <ul className="text-link-list">
                  {data.questions.map((q) => (
                    <li key={q.slug}>
                      <a href={genrankQuestionUrl(q.slug)} target="_blank" rel="noopener noreferrer">
                        {q.text}
                      </a>
                      {q.status === 'retired' ? (
                        <span className="tag" style={{ marginLeft: 6 }}>
                          종료된 질문
                        </span>
                      ) : null}
                      <span className="cell-sub">
                        4주 포함률 {formatRate(q.inclusion_rate_4w)} · 평균 순위 {formatNumber(q.mean_rank, 2)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="two-col">
            <div className="panel" aria-labelledby="comentions-title">
              <div className="panel-head">
                <h3 id="comentions-title">함께 언급된 브랜드</h3>
                <span className="panel-note">최근 4주 · 같은 답변에 등장</span>
              </div>
              {data.co_mentions.length === 0 ? (
                <p className="panel-note">함께 언급된 브랜드가 없습니다.</p>
              ) : (
                <ul className="link-list">
                  {data.co_mentions.slice(0, 12).map((m) => (
                    <li key={m.id}>
                      <Link href={`/b/${m.id}`} style={{ textDecoration: 'none', fontWeight: 600 }}>
                        {m.name}
                      </Link>
                      <span className="num">
                        답변 {formatInt(m.answers)} · 질문 {formatInt(m.questions)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="panel" aria-labelledby="sources-title">
              <div className="panel-head">
                <h3 id="sources-title">인용 출처</h3>
                <a
                  className="icon-link"
                  href={genrankSourcesUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GenRank.com 출처 순위
                </a>
              </div>
              {data.sources.length === 0 ? (
                <p className="panel-note">인용 출처 데이터가 없습니다.</p>
              ) : (
                <ul className="link-list">
                  {data.sources.slice(0, 12).map((s) => (
                    <li key={s.domain}>
                      <span>
                        <span style={{ fontWeight: 600 }}>{s.domain}</span>
                        <span className="tag" style={{ marginLeft: 6 }}>
                          {s.type}
                        </span>
                      </span>
                      <span className="num">
                        답변 {formatInt(s.answers)} · 질문 {formatInt(s.questions)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="site-title">
          <div className="section-head">
            <h2 id="site-title">웹사이트와 AI 크롤러 정책</h2>
            <span className="sub">GenRank.com이 저장한 사이트 정보 · 점수·순위에는 반영되지 않음</span>
          </div>
          <div className="panel">
            {!site ? (
              <p className="panel-note">
                GenRank.com에 이 브랜드의 웹사이트가 저장되어 있지 않습니다. 브랜드 페이지 원문에서 더 확인할 수
                있습니다.
              </p>
            ) : (
              <>
                <div className="mini-facts" style={{ marginBottom: 16 }}>
                  <span>
                    사이트{' '}
                    <a
                      href={externalUrl(site.host)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontWeight: 600 }}
                    >
                      {site.host}
                    </a>
                  </span>
                  <span>
                    최근 4주 답변이 자사 사이트를 인용 <strong>{formatInt(site.cited_answers ?? 0)}회</strong>
                  </span>
                  {site.reading ? (
                    <>
                      <span>
                        마지막 읽음 <strong>{formatDateTimeKst(site.reading.read_at)}</strong>
                      </span>
                      <span>
                        홈 응답 <strong>HTTP {site.reading.status}</strong>
                      </span>
                      <span>
                        robots.txt{' '}
                        <strong>
                          {site.reading.robots === 'found'
                            ? '있음'
                            : site.reading.robots === 'none'
                              ? '없음(전체 허용)'
                              : '읽지 못함'}
                        </strong>
                      </span>
                      <span>
                        sitemap <strong>{site.reading.sitemap === null ? '—' : site.reading.sitemap ? '있음' : '없음'}</strong>
                      </span>
                      <span>
                        llms.txt <strong>{site.reading.llms_txt === null ? '—' : site.reading.llms_txt ? '있음' : '없음'}</strong>
                      </span>
                    </>
                  ) : (
                    <span className="faint">사이트를 아직 읽지 않았습니다.</span>
                  )}
                </div>

                {crawlers.length > 0 ? (
                  <div style={{ marginBottom: 18 }}>
                    <div className="panel-head" style={{ marginBottom: 8 }}>
                      <h3 style={{ fontSize: 14 }}>검색·AI 크롤러 허용 상태</h3>
                      <span className="panel-note">
                        허용 {crawlerCounts.open ?? 0} · 일부 차단 {crawlerCounts.partial ?? 0} · 차단{' '}
                        {crawlerCounts.closed ?? 0}
                      </span>
                    </div>
                    <div className="crawler-grid">
                      {crawlers.map(([name, state]) => (
                        <div className="crawler" key={name} title={`${name}: ${crawlerStateLabel(state)}`}>
                          <span className="c-name">{name}</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <span className={`dot dot-${state}`} aria-hidden="true" />
                            <span className="faint" style={{ fontSize: 11 }}>
                              {crawlerStateLabel(state)}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="legend">
                      <span>
                        <span className="dot dot-open" aria-hidden="true" /> 허용
                      </span>
                      <span>
                        <span className="dot dot-partial" aria-hidden="true" /> 일부 경로 차단
                      </span>
                      <span>
                        <span className="dot dot-closed" aria-hidden="true" /> 차단(AI 답변 인용이 어려울 수 있음)
                      </span>
                    </div>
                  </div>
                ) : null}

                <div className="two-col">
                  <div>
                    <h3 style={{ fontSize: 14, marginBottom: 8 }}>링크 분석 (Common Crawl 웹 그래프)</h3>
                    {!site.links ? (
                      <p className="panel-note">이 도메인은 웹 그래프에 아직 집계되지 않았습니다.</p>
                    ) : (
                      <>
                        <div className="mini-facts" style={{ marginBottom: 8 }}>
                          <span>
                            링크한 도메인 <strong>{formatInt(site.links.linking_domains)}개</strong>
                          </span>
                          <span>
                            전체 {formatInt(site.links.rank.of)}개 중 <strong>{formatInt(site.links.rank.harmonic)}위</strong>
                          </span>
                          <span>기준 {site.links.release}</span>
                        </div>
                        <ul className="link-list">
                          {site.links.top.slice(0, 8).map((l) => (
                            <li key={l.domain}>
                              <span>{l.domain}</span>
                              <span className="num">자체 순위 {formatInt(l.rank)}</span>
                            </li>
                          ))}
                        </ul>
                        {site.links.cited ? (
                          <p className="hint" style={{ marginTop: 8 }}>
                            이 중 이번 에디션 답변에도 인용된 도메인 {formatInt(site.links.cited.count)}개
                            {site.links.cited.top.length > 0
                              ? ` — ${site.links.cited.top
                                  .slice(0, 4)
                                  .map((c) => `${c.domain}(${formatInt(c.answers)})`)
                                  .join(', ')}`
                              : ''}
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                  <div>
                    <h3 style={{ fontSize: 14, marginBottom: 8 }}>답변에 인용된 페이지 중 사이트로 링크한 페이지</h3>
                    {!site.cited_pages ? (
                      <p className="panel-note">아직 읽은 페이지가 없거나 사이트로 링크한 페이지가 없습니다.</p>
                    ) : (
                      <>
                        <p className="hint" style={{ marginBottom: 8 }}>
                          {site.cited_pages.week} 주차 · 링크 페이지 {formatInt(site.cited_pages.pages)}개 · 그중
                          광고·스폰서 표시 {formatInt(site.cited_pages.marked)}개
                        </p>
                        {site.cited_pages.list.length > 0 ? (
                          <ul className="link-list">
                            {site.cited_pages.list.slice(0, 8).map((p) => (
                              <li key={p.url}>
                                <a
                                  href={p.url}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow"
                                  style={{ fontSize: 12.5 }}
                                >
                                  {p.url.replace(/^https?:\/\//, '').slice(0, 60)}
                                </a>
                                <span className="num">
                                  답변 {formatInt(p.answers)} · 링크 {formatInt(p.links)}
                                  {p.marked ? ' · 표시됨' : ''}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </section>

        {shortlistHref ? (
          <div className="no-print" style={{ marginTop: 30, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Link className="btn btn-primary" href={shortlistHref}>
              {top?.name_ko ?? top?.name_en} 숏리스트에 이 브랜드 넣고 비교하기
            </Link>
            <Link className="btn" href="/">
              다른 카테고리 보기
            </Link>
          </div>
        ) : null}

        <p className="disclaimer">
          Source: GenRank.com — 모든 순위·점수·질문·인용·사이트 정보는 GenRank.com 한국 인덱스 {week ?? ''} 주차
          기준입니다. 사이트 크롤러·링크 정보는 GenRank.com이 저장한 참고 자료이며 점수와 순위에는 반영되지
          않습니다. GenRank.com은 이 브랜드를 보증하지 않습니다.
        </p>
        <JsonLd data={jsonLd} />
      </main>
    );
  } catch (error) {
    if (error instanceof GenRankError) {
      if (
        error.code === 'NOT_FOUND' ||
        error.code === 'GONE' ||
        error.code === 'WEEK_NOT_MEASURED' ||
        error.code === 'VALIDATION_ERROR'
      ) {
        notFound();
      }
      if (error.code === 'API_KEY_MISSING') {
        return (
          <main className="page">
            <nav className="breadcrumb" aria-label="경로">
              <Link href="/">카테고리</Link>
              <span className="sep">/</span>
              <span>브랜드 프로필</span>
            </nav>
            <h1 style={{ marginBottom: 20 }}>브랜드 실사 프로필</h1>
            <ApiKeyMissing context="이 브랜드의 GenRank.com 순위·4주 추이·크롤러 정책을 불러오려면 서버에 API 키가 필요합니다." />
          </main>
        );
      }
      return (
        <main className="page">
          <ErrorScreen error={error.toJSON()} fallbackHref="/" />
        </main>
      );
    }
    return (
      <main className="page">
        <ErrorScreen error={serializeError(error)} fallbackHref="/" />
      </main>
    );
  }
}
