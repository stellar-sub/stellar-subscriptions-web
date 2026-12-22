/**
 * Shared CSV helpers.
 *
 * Neutralises spreadsheet formula injection (CSV injection) by prefixing any
 * value that starts with `=`, `+`, `-` or `@` with a single quote, then applies
 * RFC 4180 quoting when the value contains a comma, quote or line break.
 */

const FORMULA_PREFIX = /^[=+\-@]/;

export function escapeCsvField(value: string): string {
  const neutralised = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(neutralised)) return `"${neutralised.replace(/"/g, '""')}"`;
  return neutralised;
}

export function buildCsv(rows: ReadonlyArray<ReadonlyArray<string | number | bigint>>): string {
  return rows
    .map((row) => row.map((field) => escapeCsvField(String(field))).join(','))
    .join('\r\n');
}
