'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '@/lib/api';

export function useApi(path, options = {}) {
  const { immediate = true, params } = options;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);

  const serializedParams = params ? JSON.stringify(params) : '';

  const requestUrl = useMemo(() => {
    if (!path) return '';
    if (!serializedParams) return path;
    const parsed = JSON.parse(serializedParams);
    const entries = Object.entries(parsed).filter(([, v]) => v !== undefined && v !== null && v !== '');
    if (entries.length === 0) return path;
    const qs = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
    return qs ? `${path}?${qs}` : path;
  }, [path, serializedParams]);

  const fetchData = useCallback(async () => {
    if (!requestUrl) return;
    setLoading(true);
    setError(null);
    const { data: result, error: err } = await api.get(requestUrl);
    if (err) {
      setError(err);
    } else {
      setData(result);
    }
    setLoading(false);
  }, [requestUrl]);

  useEffect(() => {
    if (immediate) {
      fetchData();
    }
  }, [fetchData, immediate]);

  return { data, loading, error, refetch: fetchData };
}

export default useApi;
