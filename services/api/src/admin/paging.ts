import type { AdminListQuery } from './admin.dto.js';

/** One page of a list, with the total so the screen can show how many there are and how many pages. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

const DEFAULT_PAGE_SIZE = 25;
/** The most rows one export will write. Bigger reports need a date range first. */
export const EXPORT_ROW_LIMIT = 5000;

export function pageArgs(query: AdminListQuery): { skip: number; take: number; page: number; pageSize: number } {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
  return { skip: (page - 1) * pageSize, take: pageSize, page, pageSize };
}

export function pageOf<T>(items: T[], total: number, args: { page: number; pageSize: number }): Page<T> {
  return { items, total, page: args.page, pageSize: args.pageSize };
}

/** The same filters, starting at the first page, and as many rows as an export allows. */
export function exportQuery(query: AdminListQuery): AdminListQuery {
  return { ...query, page: 1, pageSize: EXPORT_ROW_LIMIT };
}
