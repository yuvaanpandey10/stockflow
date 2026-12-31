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

const queryCache = new Map<string, CacheEntry<unknown>>();
const inFlightQueries = new Map<string, Promise<unknown>>();

export function invalidateApiQuery(key?: string) {
  if (key) {
    queryCache.delete(key);
    return;
  }
  queryCache.clear();
}

export function useApiQuery<T>(
  key: string,
  query: () => Promise<T>,
  options: { enabled?: boolean; staleTime?: number; initialData?: T } = {},
) {
  const { enabled = true, staleTime = 30_000, initialData } = options;
  const queryRef = useRef(query);
  queryRef.current = query;

  const initialKey = useRef(key);
  const cached = queryCache.get(key) as CacheEntry<T> | undefined;
  const seedData = initialKey.current === key ? initialData : undefined;
  const [state, setState] = useState<QueryState<T>>(() => ({
    data: cached?.data ?? seedData,
    loading: enabled && !cached && seedData === undefined,
    error: null,
  }));
  const requestVersion = useRef(0);

  const execute = useCallback(
    async (force: boolean) => {
      if (!enabled) {
        setState({ data: undefined, loading: false, error: null });
        return undefined;
      }

      const current = queryCache.get(key) as CacheEntry<T> | undefined;
      if (
        !force &&
        current &&
        Date.now() - current.updatedAt < staleTime
      ) {
        setState({ data: current.data, loading: false, error: null });
        return current.data;
      }

      const version = ++requestVersion.current;
      setState((previous) => ({
        data: previous.data,
        loading: true,
        error: null,
      }));

      let pending: Promise<T> | undefined;
      try {
        pending = inFlightQueries.get(key) as Promise<T> | undefined;
        if (!pending) {
          pending = queryRef.current();
          inFlightQueries.set(key, pending);
        }

        const data = await pending;
        queryCache.set(key, { data, updatedAt: Date.now() });
        if (requestVersion.current === version) {
          setState({ data, loading: false, error: null });
        }
        return data;
      } catch (caught) {
        if (requestVersion.current === version) {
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
        if (pending && inFlightQueries.get(key) === pending) {
          inFlightQueries.delete(key);
        }
      }
    },
    [enabled, key, staleTime],
  );

  useEffect(() => {
    const current = queryCache.get(key) as CacheEntry<T> | undefined;
    if (!current && seedData !== undefined) {
      queryCache.set(key, { data: seedData, updatedAt: Date.now() });
      setState({ data: seedData, loading: false, error: null });
      return () => {
        requestVersion.current += 1;
      };
    }
    setState({
      data: current?.data,
      loading: enabled && !current,
      error: null,
    });
    void execute(false).catch(() => undefined);
    return () => {
      requestVersion.current += 1;
    };
  }, [enabled, execute, key, seedData]);

  const refetch = useCallback(() => execute(true), [execute]);

  return { ...state, refetch };
}
