import {
  useQuery,
  type QueryKey,
  type QueryStatus,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { getErrorCode } from "./error-messages";

// A lost response can already have been billed. retryOnMount alone doesn't
// cover changing keys on the same screen. Keep a failure until the user
// explicitly calls refetch. A read-only cache miss is safe to check again.
export function paidSearchOptions(ready: boolean) {
  return {
    enabled: ({ state }: { state: { status: QueryStatus; error?: unknown } }) =>
      ready &&
      (state.status !== "error" ||
        (import.meta.env.OPENSEO_SAVED_SEARCHES === true &&
          getErrorCode(state.error) === "COST_NOT_APPROVED")),
    retry: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  } as const;
}

// A saved read is the only request navigation, focus and query invalidation can issue.
export function lookupRequest(refresh = false) {
  return import.meta.env.OPENSEO_SAVED_SEARCHES
    ? { headers: { "x-openseo-lookup": refresh ? "refresh" : "saved" } }
    : {};
}

export type SavedLookup = {
  queryKey: QueryKey;
  load: () => Promise<unknown>;
  missing: boolean;
  fetchedAt?: string;
};

export function lookupAction(
  queryKey: QueryKey,
  run: (refresh: boolean) => Promise<unknown>,
  query: { data?: unknown; error: unknown; isFetching: boolean },
): SavedLookup | undefined {
  if (!import.meta.env.OPENSEO_SAVED_SEARCHES || query.isFetching) return;
  const { data } = query;
  const missing =
    data === undefined && getErrorCode(query.error) === "COST_NOT_APPROVED";
  if (!missing && data === undefined) return;
  const fetchedAt =
    data && typeof data === "object" && "fetchedAt" in data
      ? data.fetchedAt
      : undefined;
  return {
    queryKey,
    load: () => run(true),
    missing,
    fetchedAt: typeof fetchedAt === "string" ? fetchedAt : undefined,
  };
}

export function usePaidSearch<T>({
  queryFn,
  ...options
}: Omit<UseQueryOptions<T>, "queryFn"> & {
  queryFn: (refresh: boolean) => Promise<T>;
}) {
  const query = useQuery({ ...options, queryFn: () => queryFn(false) });
  return { ...query, lookup: lookupAction(options.queryKey, queryFn, query) };
}
