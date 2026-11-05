/**
 * Writes rows as CSV. A byte order mark at the start lets Excel read the naira symbol and accents correctly.
 * Money columns are kobo, as in the rest of the API.
 */
export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const escape = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    const text = String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [columns.join(','), ...rows.map((row) => columns.map((column) => escape(row[column])).join(','))];
  return `﻿${lines.join('\r\n')}\r\n`;
}
