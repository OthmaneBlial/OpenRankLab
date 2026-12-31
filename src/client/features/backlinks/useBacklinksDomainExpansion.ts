import {
  lookupAction,
  lookupRequest,
  type SavedLookup,
} from "@/client/lib/paidSearchOptions";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { getBacklinksRows } from "@/serverFunctions/backlinks";
import type { BacklinksRow, BacklinksSearchState } from "./backlinksPageTypes";

const DOMAIN_LINKS_PAGE_SIZE = 100;
const DOMAIN_LINKS_STALE_TIME_MS = 5 * 60 * 1000;

export type BacklinksDomainEntry =
  | { status: "loading" }
  | { status: "error"; lookup?: SavedLookup }
  | { status: "ready"; lookup?: SavedLookup; rows: BacklinksRow[] };

export type BacklinksDomainExpansion = {
  expandedDomains: ReadonlySet<string>;
  /** One entry per expanded domain; keyed by the row's raw domainFrom. */
  entriesByDomain: Record<string, BacklinksDomainEntry>;
  toggleDomain: (domain: string) => void;
};

/**
 * Lazily loads the full link list for referring domains the user expands in
 * the one-per-domain backlinks view. Each expansion is one billed DataForSEO
 * request (capped at 100 links), cached client-side and in R2.
 */
export function useBacklinksDomainExpansion({
  projectId,
  searchState,
  rows,
}: {
  projectId: string;
  searchState: BacklinksSearchState;
  rows: BacklinksRow[];
}): BacklinksDomainExpansion {
  const { target, scope, includeSpam } = searchState;
  const [expanded, setExpanded] = useState<string[]>([]);

  // Collapse everything when the lookup changes.
  useEffect(() => {
    setExpanded([]);
  }, [projectId, target, scope]);

  const requests = expanded.map((domain) => ({
    enabled:
      searchState.tab === "backlinks" &&
      searchState.view !== "all" &&
      rows.some((row) => row.domainFrom === domain),
    queryKey: [
      "backlinksDomainLinks",
      projectId,
      scope,
      target,
      domain,
      includeSpam ?? false,
    ] as const,
    staleTime: DOMAIN_LINKS_STALE_TIME_MS,
    retry: false,
    load: (refresh: boolean) =>
      getBacklinksRows({
        ...lookupRequest(refresh),
        data: {
          projectId,
          target,
          scope,
          page: 1,
          pageSize: DOMAIN_LINKS_PAGE_SIZE,
          sortField: "rank",
          sortOrder: "desc",
          filters: { domainFrom: domain },
          mode: "as_is",
          hideSpam: !includeSpam,
        },
      }),
  }));
  const queries = useQueries({
    queries: requests.map(({ load, ...options }) => ({
      ...options,
      queryFn: () => load(false),
    })),
  });

  const entriesByDomain: Record<string, BacklinksDomainEntry> = {};
  expanded.forEach((domain, index) => {
    const query = queries[index];
    const request = requests[index];
    if (!query || !request) return;
    const lookup = lookupAction(request.queryKey, request.load, query);
    entriesByDomain[domain] = query.data
      ? { status: "ready", rows: query.data.rows, lookup }
      : query.error
        ? { status: "error", lookup }
        : { status: "loading" };
  });

  const expandedDomains = useMemo(() => new Set(expanded), [expanded]);

  const toggleDomain = useCallback((domain: string) => {
    setExpanded((current) =>
      current.includes(domain)
        ? current.filter((entry) => entry !== domain)
        : [...current, domain],
    );
  }, []);

  return { expandedDomains, entriesByDomain, toggleDomain };
}
