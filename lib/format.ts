const numberFormatter = new Intl.NumberFormat('en-US');

/** 1234567.8 -> "1,234,567.8" (locale-independent so SSR and client match). */
export function formatNumber(value: number, digits = 1): string {
  const fixed = value.toFixed(digits);
  const [intPart, frac] = fixed.split('.');
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${withCommas}.${frac}` : withCommas;
}

export function formatInt(value: number): string {
  return numberFormatter.format(Math.round(value));
}

export function formatScore(value: number): string {
  return formatNumber(value, 1);
}

/** inclusion_rate_4w is a 0..1 fraction. */
export function formatRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return '—';
  return `${Math.round(rate * 100)}%`;
}

/** Inputs are in 만원 (10,000 KRW). */
export function formatManwon(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '미입력';
  return `${formatInt(value)}만원`;
}

export function formatAnnualKrw(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '미입력';
  return `연 ${formatInt(value)}만원`;
}

export function formatDateTimeKst(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatTimeKst(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

/** 2026-12-20 (a Sunday, KST) -> "2026-12-20 주차" */
export function formatWeek(weekStart: string | null | undefined): string {
  if (!weekStart) return '—';
  return `${weekStart} 주차`;
}

export function rankDelta(rank: number, previousRank: number | null): { text: string; direction: 'up' | 'down' | 'flat' | 'new' } {
  if (previousRank === null || previousRank === undefined) return { text: '신규', direction: 'new' };
  const diff = previousRank - rank;
  if (diff > 0) return { text: `▲${diff}`, direction: 'up' };
  if (diff < 0) return { text: `▼${Math.abs(diff)}`, direction: 'down' };
  return { text: '—', direction: 'flat' };
}

export function todayIsoDateKst(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return parts; // YYYY-MM-DD
}
