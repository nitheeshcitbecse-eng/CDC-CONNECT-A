import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRequestTracker } from "../utils/requestTracker";

// Loads data on mount (and whenever deps change).
// Returns { data, error, loading, refreshing, reload, refresh, setData, isCurrent, tracker }.
export function useAsync(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [refreshing, setRefreshing] = useState(false);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  // Only the latest request may update state (see requestTracker.js).
  const trackerRef = useRef(null);
  if (!trackerRef.current) trackerRef.current = createRequestTracker();

  const reload = useCallback(async () => {
    const isLatest = trackerRef.current.begin();
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await loaderRef.current();
      if (isLatest()) setState({ data, error: null, loading: false });
      return data;
    } catch (error) {
      if (isLatest() && error?.name !== "AbortError") setState((s) => ({ ...s, error, loading: false }));
      return null;
    }
  }, []);

  // Pull-to-refresh: same request, but the list stays on screen with a refresh spinner.
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  }, [reload]);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => () => trackerRef.current.invalidate(), []);

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === "function" ? updater(s.data) : updater }));
  }, []);

  return { ...state, refreshing, reload, refresh, setData, tracker: trackerRef.current };
}

export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

// Reload when a screen comes back into focus (e.g. after editing on a pushed screen).
// The first focus is skipped: useAsync already loads on mount.
export function useReloadOnFocus(reload) {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      reload();
    }, [reload]),
  );
}
