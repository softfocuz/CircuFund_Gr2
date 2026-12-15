import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Load data from an API service function.
 *   const { data, loading, error, reload } = useApi(() => groupService.list(query), [query]);
 * Screens refresh quietly (no spinner) whenever any change is saved anywhere
 * in the app, so lists, counters and the notification bell stay in sync.
 */
export function useApi(fetcher, deps = [], { refreshOnChange = true, enabled = true } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const requestId = useRef(0);

  const load = useCallback(
    async (quiet = false) => {
      if (!enabled) return;
      const id = ++requestId.current;
      if (!quiet) setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const data = await fetcherRef.current();
        if (id === requestId.current) setState({ data, loading: false, error: null });
      } catch (error) {
        if (id === requestId.current) setState((s) => ({ data: quiet ? s.data : null, loading: false, error }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, ...deps]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!refreshOnChange) return undefined;
    const onChange = () => load(true);
    window.addEventListener("cf:data-changed", onChange);
    return () => window.removeEventListener("cf:data-changed", onChange);
  }, [load, refreshOnChange]);

  return { ...state, reload: () => load(), setData: (data) => setState((s) => ({ ...s, data })) };
}

/** Run a saving action with a busy flag and field-level errors from the API. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const run = useCallback(async (action) => {
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      return await action();
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setFieldErrors(err.details || {});
      throw err;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, fieldErrors, setError, setFieldErrors, run };
}
