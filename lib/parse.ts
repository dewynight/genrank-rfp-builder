/**
 * Parsing helpers for the numeric buyer inputs (budget, seats, annual quote).
 *
 * `<input type="number">` hands the component raw strings such as "-100", "1e6" or "1.5".
 * Stripping non-digits turned "-100" into 100 and "1e6" into 16, so parse the value the way
 * the browser means it and reject (return null) anything negative or non-finite.
 */
export function parseNonNegativeNumber(
  raw: string,
  opts: { integer?: boolean; max?: number } = {},
): number | null {
  const text = raw.trim();
  if (text === '') return null;
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0) return null;
  const value = opts.integer ? Math.round(n) : n;
  const max = opts.max ?? Number.MAX_SAFE_INTEGER;
  return Math.min(value, max);
}

export const MAX_BUDGET_MANWON = 1_000_000_000; // 1억 만원 = 1조 원 / 월
export const MAX_SEATS = 10_000_000;
export const MAX_QUOTE_MANWON = 1_000_000_000_000; // 1조 만원 = 1경 원 / 년
