import { useCallback, useEffect, useRef, useState } from "react";

type CacheEntry<T> = {
  data: T;
  updatedAt: number;
};

type QueryState<T> = {
  data: T | undefined;
  loading: boolean;
  error: string | null;
};

type QueryListener = () => void;

const queryCache = new Map<string, CacheEntry<unknown>>();
const inFlightQueries = new Map<string, Promise<unknown>>();
const queryListeners = new Map<string, Set<QueryListener>>();
const MAX_CACHE_ENTRIES = 200;

function writeCache<T>(key: string, entry: CacheEntry<T>) {
  queryCache.delete(key);
  queryCache.set(key, entry);
  while (queryCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = queryCache.keys().next().value;
    if (oldestKey === undefined) break;
    queryCache.delete(oldestKey);
  }
}

function publish(key: string) {
  queryListeners.get(key)?.forEach((listener) => listener());
}

function subscribe(key: string, listener: QueryListener) {
  const listeners = queryListeners.get(key) ?? new Set<QueryListener>();
  listeners.add(listener);
  queryListeners.set(key, listeners);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) queryListeners.delete(key);
  };
}

/**
 * Invalidates one query key, or the entire query cache when no key is given.
 * Active subscribers are notified immediately and refetch using their own query
 * function. Query keys should include every tenant/organization identifier.
 */
export function invalidateApiQuery(key?: string) {
  if (key === undefined) {
    const keys = new Set([...queryCache.keys(), ...queryListeners.keys()]);
    for (const cachedKey of keys) {
      const entry = queryCache.get(cachedKey);
      if (entry) entry.updatedAt = 0;
      publish(cachedKey);
    }
    return;
  }

  const entry = queryCache.get(key);
  if (entry) entry.updatedAt = 0;
  publish(key);
}

export function clearApiQueryCache() {
  queryCache.clear();
  for (const key of queryListeners.keys()) publish(key);
}

/** Invalidates every cached query whose key starts with the supplied prefix. */
export function invalidateApiQueries(prefix: string) {
  const keys = new Set([...queryCache.keys(), ...queryListeners.keys()]);
  for (const key of keys) {
    if (!key.startsWith(prefix)) continue;
    const entry = queryCache.get(key);
    if (entry) entry.updatedAt = 0;
    publish(key);
  }
}

export function useApiQuery<T>(
  key: string,
  query: () => Promise<T>,
  options: {
    enabled?: boolean;
    staleTime?: number;
    initialData?: T | undefined;
    refetchOnWindowFocus?: boolean;
    refetchOnReconnect?: boolean;
    refetchInterval?: number;
  } = {},
) {
  const {
    enabled = true,
    staleTime = 30_000,
    initialData,
    refetchOnWindowFocus = true,
    refetchOnReconnect = true,
    refetchInterval,
  } = options;
  const queryRef = useRef(query);
  queryRef.current = query;
  const initialKey = useRef(key);
  const seedData = initialKey.current === key ? initialData : undefined;
  const requestVersion = useRef(0);
  const mounted = useRef(false);
  const [stateKey, setStateKey] = useState(key);
  const cachedForKey = queryCache.get(key) as CacheEntry<T> | undefined;
  const [state, setState] = useState<QueryState<T>>(() => {
    const cached = cachedForKey;
    return {
      data: cached?.data ?? seedData,
      loading: enabled && !cached && seedData === undefined,
      error: null,
    };
  });

  const execute = useCallback(
    async (force: boolean) => {
      if (!enabled) {
        if (mounted.current) {
          setState({ data: undefined, loading: false, error: null });
        }
        return undefined;
      }

      const current = queryCache.get(key) as CacheEntry<T> | undefined;
      if (!force && current && Date.now() - current.updatedAt < staleTime) {
        if (mounted.current) {
          setState({ data: current.data, loading: false, error: null });
        }
        return current.data;
      }

      const version = ++requestVersion.current;
      if (mounted.current) {
        setState((previous) => ({
          data: current?.data ?? previous.data,
          loading: true,
          error: null,
        }));
      }

      let pending = inFlightQueries.get(key) as Promise<T> | undefined;
      if (!pending) {
        pending = Promise.resolve().then(() => queryRef.current());
        inFlightQueries.set(key, pending);
      }

      try {
        const data = await pending;
        // Only the latest request may replace cache data. A forced request that
        // joined an older in-flight request still resolves to that shared value.
        const latest = inFlightQueries.get(key) === pending;
        if (latest) writeCache(key, { data, updatedAt: Date.now() });
        if (mounted.current && requestVersion.current === version) {
          setState({ data, loading: false, error: null });
        }
        return data;
      } catch (caught) {
        if (mounted.current && requestVersion.current === version) {
          setState((previous) => ({
            data: previous.data,
            loading: false,
            error:
              caught instanceof Error
                ? caught.message
                : "Unable to load this information.",
          }));
        }
        throw caught;
      } finally {
        if (inFlightQueries.get(key) === pending) {
          inFlightQueries.delete(key);
        }
      }
    },
    [enabled, key, staleTime],
  );

  useEffect(() => {
    mounted.current = true;
    setStateKey(key);

    if (!enabled) {
      setState({ data: undefined, loading: false, error: null });
      return () => {
        mounted.current = false;
        requestVersion.current += 1;
      };
    }

    const cached = queryCache.get(key) as CacheEntry<T> | undefined;
    if (!cached && seedData !== undefined) {
      writeCache(key, { data: seedData, updatedAt: Date.now() });
      setState({ data: seedData, loading: false, error: null });
    } else {
      setState({
        data: cached?.data,
        loading: !cached,
        error: null,
      });
      void execute(false).catch(() => undefined);
    }

    const unsubscribe = subscribe(key, () => {
      const latest = queryCache.get(key) as CacheEntry<T> | undefined;
      if (latest) {
        setState((previous) => ({ ...previous, data: latest.data }));
      }
      void execute(true).catch(() => undefined);
    });

    return () => {
      mounted.current = false;
      requestVersion.current += 1;
      unsubscribe();
    };
  }, [enabled, execute, key, seedData]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const refresh = () => void execute(true).catch(() => undefined);
    if (refetchOnWindowFocus) window.addEventListener("focus", refresh);
    if (refetchOnReconnect) window.addEventListener("online", refresh);
    const interval =
      refetchInterval && refetchInterval > 0
        ? window.setInterval(refresh, refetchInterval)
        : undefined;
    return () => {
      if (refetchOnWindowFocus) window.removeEventListener("focus", refresh);
      if (refetchOnReconnect) window.removeEventListener("online", refresh);
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, [
    enabled,
    execute,
    refetchInterval,
    refetchOnReconnect,
    refetchOnWindowFocus,
  ]);

  const refetch = useCallback(() => execute(true), [execute]);

  const visibleState =
    stateKey === key
      ? state
      : {
          data: cachedForKey?.data ?? seedData,
          loading: enabled && !cachedForKey && seedData === undefined,
          error: null,
        };

  return { ...visibleState, refetch };
}
