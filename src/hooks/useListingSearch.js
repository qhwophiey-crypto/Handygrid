/**
 * Owner: Member 7 (Search) & Member 3 (Customer UI)
 * Purpose: Runs a (demo) listing search whenever filters change and exposes
 * loading / success / error states. Swap the service import for the real API later.
 */
import { useCallback, useEffect, useState } from 'react';
import { searchListings } from '../services/demoCatalogService.js';

export default function useListingSearch(filters, preview) {
  const [state, setState] = useState({ status: 'loading', results: [], totalInScope: 0, error: null });
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(filters);

  useEffect(() => {
    const controller = new AbortController();
    setState((prev) => ({ ...prev, status: 'loading', error: null }));

    if (preview === 'loading') return () => controller.abort();

    searchListings(filters, { signal: controller.signal, preview })
      .then(({ results, totalInScope }) => setState({ status: 'success', results, totalInScope, error: null }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setState({ status: 'error', results: [], totalInScope: 0, error });
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, preview, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { ...state, retry };
}
