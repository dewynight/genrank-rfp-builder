/**
 * v4 Rank-Flip diagnostic — "AI 추천 순위 vs 우리 조건 예시 순위" 판독.
 *
 * Pure module (safe for server, client and the OG route).
 *
 * Definitions (every figure is computed from GenRank.com API v2 rows — rank / score /
 * previous_rank — plus the buyer's own weighting focus):
 *  - shortlistOrder : GenRank rank order *within the selected shortlist* (1..n).
 *  - weightedRank   : order by the labelled *sample* weighted score (exposure ↔ momentum).
 *  - flip           : shortlistOrder !== weightedRank. A flip is 'up' when the candidate
 *                     rises above its GenRank position and 'down' when it falls below it.
 *
 * A flip is a difference between two orderings of the same real GenRank rows. It is NOT
 * a claim that GenRank.com's ranking is wrong; every screen that shows a flip labels the
 * weighted order as a buyer-side sample evaluation separate from GenRank's official rank.
 */
import { formatNumber } from './format';
import {
  STUDIO_SHORTLIST_MAX,
  STUDIO_SHORTLIST_MIN,
  scoreStudioCandidates,
  type StudioCategoryData,
} from './studio';
import type { RankingRow } from './types';

export interface FlipRow {
  row: RankingRow;
  /** 1..n — GenRank order inside the selected shortlist */
  shortlistOrder: number;
  /** 1..n — order by the sample weighted score */
  weightedRank: number;
  /** shortlistOrder − weightedRank. >0 = rose above its GenRank position (up flip). */
  delta: number;
  direction: 'up' | 'down' | 'same';
  exposure: number;
  momentum: number;
  weighted: number;
}

export interface FlipDiagnosis {
  categoryKey: string;
  categoryName: string;
  tab: string;
  weekStart: string;
  previousWeek: string;
  methodologyVersion: string;
  focus: number;
  pickedCount: number;
  /** Selected candidates ordered by weightedRank */
  rows: FlipRow[];
  /** Only flipped candidates, biggest |delta| first */
  flips: FlipRow[];
  /** Up flips — candidates the GenRank order alone would have under-ranked */
  blindSpots: FlipRow[];
  /** Down flips — candidates the GenRank order alone would have over-ranked */
  demoted: FlipRow[];
  /** GenRank #1 in the category (even if not selected) */
  topLeader: RankingRow;
  /** GenRank #1 inside the selected shortlist, if selected */
  topLeaderSelected: FlipRow | null;
  /** Sample weighted #1 */
  weightedLeader: FlipRow;
  /** true when the sample weighted #1 is not the GenRank #1 */
  leaderChanged: boolean;
}

export function buildFlipDiagnosis(
  category: StudioCategoryData,
  pickedIds: string[],
  focus: number,
): FlipDiagnosis | null {
  const topLeader = category.rows[0];
  if (!topLeader) return null;
  const selected = category.rows.filter((r) => pickedIds.includes(r.id));
  if (selected.length === 0) return null;

  const leaderScore = topLeader.score;
  const scores = scoreStudioCandidates(selected, focus, leaderScore);
  const scoreById = new Map(scores.map((s) => [s.row.id, s]));

  const rows: FlipRow[] = selected.map((row, index) => {
    const score = scoreById.get(row.id);
    const shortlistOrder = index + 1; // selected preserves category.rows (rank ascending)
    const weightedRank = score?.weightedRank ?? shortlistOrder;
    const delta = shortlistOrder - weightedRank;
    return {
      row,
      shortlistOrder,
      weightedRank,
      delta,
      direction: delta > 0 ? 'up' : delta < 0 ? 'down' : 'same',
      exposure: score?.exposure ?? 0,
      momentum: score?.momentum ?? 0,
      weighted: score?.weighted ?? 0,
    };
  });

  const ordered = rows
    .slice()
    .sort((a, b) => a.weightedRank - b.weightedRank || a.row.rank - b.row.rank);
  const flips = rows
    .filter((r) => r.direction !== 'same')
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.weightedRank - b.weightedRank);

  const weightedLeader = ordered[0];
  const topLeaderSelected = rows.find((r) => r.row.id === topLeader.id) ?? null;

  return {
    categoryKey: category.key,
    categoryName: category.name,
    tab: category.tab,
    weekStart: category.weekStart,
    previousWeek: category.previousWeek,
    methodologyVersion: category.methodologyVersion,
    focus,
    pickedCount: selected.length,
    rows: ordered,
    flips,
    blindSpots: flips.filter((f) => f.direction === 'up'),
    demoted: flips.filter((f) => f.direction === 'down'),
    topLeader,
    topLeaderSelected,
    weightedLeader,
    leaderChanged: weightedLeader.row.id !== topLeader.id,
  };
}

/** One-line factual "shock report" — never says the AI ranking was wrong. */
export function flipShockLine(d: FlipDiagnosis): string {
  const leader = d.topLeader;
  if (d.leaderChanged) {
    if (d.topLeaderSelected) {
      return `AI 추천 1위 ${leader.name}는 우리 조건에서 ${d.topLeaderSelected.weightedRank}위 — 우리 조건 예시 1위는 ${d.weightedLeader.row.name}(GenRank ${d.weightedLeader.row.rank}위)입니다.`;
    }
    return `AI 추천 1위 ${leader.name}는 이 숏리스트에 없고, 우리 조건 예시 1위는 ${d.weightedLeader.row.name}(GenRank ${d.weightedLeader.row.rank}위)입니다.`;
  }
  if (d.flips.length === 0) {
    return `AI 추천 1위 ${leader.name}이(가) 우리 조건에서도 1위 — 선택한 후보 ${d.pickedCount}곳의 순서가 GenRank와 같습니다.`;
  }
  return `AI 추천 1위 ${leader.name}이(가) 우리 조건에서도 1위 — 다만 ${d.flips.length}곳의 순서가 뒤집혔습니다.`;
}

/** "GenRank 순위만 따랐다면 놓쳤을 후보" — factual line built from up flips. */
export function flipBlindSpotLine(d: FlipDiagnosis): string | null {
  if (d.blindSpots.length > 0) {
    const items = d.blindSpots
      .slice(0, 3)
      .map((f) => `${f.row.name}(GenRank ${f.row.rank}위→예시 ${f.weightedRank}위)`)
      .join(', ');
    const more = d.blindSpots.length > 3 ? ` 외 ${d.blindSpots.length - 3}곳` : '';
    return `GenRank 순위만 따랐다면 놓쳤을 후보: ${items}${more}.`;
  }
  if (d.demoted.length > 0) {
    const items = d.demoted
      .slice(0, 3)
      .map((f) => `${f.row.name}(GenRank ${f.row.rank}위→예시 ${f.weightedRank}위)`)
      .join(', ');
    return `GenRank 순위만 따르면 과대평가하게 되는 후보: ${items}.`;
  }
  return null;
}

/** Compact flip list for share text: "Notion 4→3 ▲1 · Slack 3→4 ▼1" */
export function flipCompactList(d: FlipDiagnosis, max = 4): string {
  const items = d.flips.slice(0, max).map((f) => {
    const arrow = f.direction === 'up' ? '▲' : '▼';
    return `${f.row.name} ${f.row.rank}→${f.weightedRank} ${arrow}${Math.abs(f.delta)}`;
  });
  if (d.flips.length > max) items.push(`외 ${d.flips.length - max}곳`);
  return items.join(' · ');
}

/** One-line summary for Slack / KakaoTalk copy. */
export function flipShareLine(d: FlipDiagnosis, url: string): string {
  const head = `[RFP Builder] ${d.tab} ${d.weekStart} · 노출 ${d.focus} : 모멘텀 ${100 - d.focus}`;
  let body: string;
  if (d.leaderChanged) {
    const oldLeader = d.topLeaderSelected
      ? `AI 추천 1위 ${d.topLeader.name}는 ${d.topLeaderSelected.weightedRank}위`
      : `AI 추천 1위 ${d.topLeader.name}는 미선택`;
    body = `${oldLeader} → 우리 조건 예시 1위 ${d.weightedLeader.row.name}(GenRank ${d.weightedLeader.row.rank}위)`;
  } else if (d.flips.length === 0) {
    body = `AI 추천 1위 ${d.topLeader.name} 유지 · 역전 0곳`;
  } else {
    body = `AI 추천 1위 ${d.topLeader.name} 유지 · 역전 ${d.flips.length}곳`;
  }
  const flips = d.flips.length > 0 ? ` (${flipCompactList(d)})` : '';
  return `${head} — ${body}${flips}. ${url} (Source: GenRank.com · 예시 가중 평가, 공식 순위 아님)`;
}

/** Short factual label for a flipped row badge: "4→3 ▲1" */
export function flipBadgeText(f: FlipRow): string {
  return `${f.row.rank}→${f.weightedRank} ${f.direction === 'up' ? '▲' : '▼'}${Math.abs(f.delta)}`;
}

/** Weighted-score note shared by UI and OG card. */
export function flipBasisNote(d: FlipDiagnosis, leaderScore: number): string {
  return `가중 점수 = (노출 신뢰도 × ${d.focus} + 모멘텀 × ${100 - d.focus}) ÷ 100 · 노출 신뢰도 = 이번 주 GenRank 점수 ÷ 1위 점수(${formatNumber(leaderScore, 1)}) × 100 · 모멘텀 = 50 + (전주 순위 − 이번 주 순위) × 10`;
}

export { STUDIO_SHORTLIST_MAX, STUDIO_SHORTLIST_MIN };
