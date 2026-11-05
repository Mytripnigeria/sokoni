import { useCallback, useEffect, useState } from 'react';

import { api, messageOf } from './api';

interface ApiState<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
}

/**
 * Loads one resource and reloads when `path` changes or `reload` is called.
 * Pass `null` as the path to wait (for example until a parent id is known).
 */
export function useApi<T>(path: string | null): ApiState<T> & { reload: () => void } {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<ApiState<T>>({ data: undefined, error: null, loading: path !== null });

  useEffect(() => {
    if (path === null) return;
    let active = true;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    api
      .get<T>(path)
      .then((data) => {
        if (active) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (active) setState({ data: undefined, error: messageOf(error), loading: false });
      });
    return () => {
      active = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { ...state, reload };
}
