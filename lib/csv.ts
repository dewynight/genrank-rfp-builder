export type CsvCell = string | number | null | undefined;

/**
 * Spreadsheet apps evaluate a cell that begins with = + - @ (or a tab/CR) as a formula.
 * Buyer-entered text (memo, organization, requirement labels) is exported to CSV, so a cell
 * like `=SUM(...)` or `=HYPERLINK(...)` must stay plain text. A leading apostrophe marks the
 * cell as text in Excel and LibreOffice. Numeric cells are never rewritten.
 */
function neutralizeFormula(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function escapeCell(cell: CsvCell): string {
  if (cell === null || cell === undefined) return '';
  const raw =
    typeof cell === 'number'
      ? String(cell)
      : neutralizeFormula(String(cell).replace(/\r\n|\r|\n/g, '\r\n'));
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/** UTF-8 BOM + CRLF so Excel on Windows opens Korean text correctly. */
export function buildCsv(rows: CsvCell[][]): string {
  const body = rows.map((row) => row.map(escapeCell).join(',')).join('\r\n');
  return `\uFEFF${body}\r\n`;
}

export function safeFileName(input: string): string {
  return input
    .normalize('NFC')
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}
