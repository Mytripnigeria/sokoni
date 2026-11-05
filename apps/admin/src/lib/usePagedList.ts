import { useState } from 'react';

import { withQuery } from './api';
import { useApi } from './useApi';
import type { Page } from '../types';

export interface PagedTab {
  id: string;
  label: string;
  /** The filters this tab sends to the API, such as `{ status: 'DRAFT' }`. */
  params: Record<string, string>;
}

/**
 * One screen's list, read a page at a time from the server. The tab, the search text and the page number are all
 * sent to the API, so the total is the real total and the export matches exactly what is on screen.
 */
export function usePagedList<T>(basePath: string, tabs: PagedTab[], fixed: Record<string, string> = {}) {
  const [tabId, setTabId] = useState(tabs[0]?.id ?? '');
  const [query, setQueryText] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const tab = tabs.find((item) => item.id === tabId)?.params ?? {};
  const filters = { ...fixed, ...tab, ...(query.trim() ? { q: query.trim() } : {}) };
  const list = useApi<Page<T>>(withQuery(basePath, { ...filters, page, pageSize }));

  return {
    items: list.data?.items,
    total: list.data?.total ?? 0,
    page,
    pageSize,
    setPage,
    tab: tabId,
    tabList: tabs.map(({ id, label }) => ({ id, label })),
    setTab: (id: string) => {
      setTabId(id);
      setPage(1);
    },
    query,
    setQuery: (text: string) => {
      setQueryText(text);
      setPage(1);
    },
    loading: list.loading,
    error: list.error,
    reload: list.reload,
    /** The current filters, for the CSV export. */
    filters,
  };
}
