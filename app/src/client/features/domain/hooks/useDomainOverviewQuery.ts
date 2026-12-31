import {
  paidSearchOptions,
  usePaidSearch,
  lookupRequest,
} from "@/client/lib/paidSearchOptions";
import { getDomainOverview } from "@/serverFunctions/domain";
import type { ResearchScope } from "@/shared/researchScope";

type Input = {
  projectId: string;
  domain: string;
  scope: ResearchScope;
  locationCode: number | undefined;
};

export function useDomainOverviewQuery(input: Input) {
  const trimmedDomain = input.domain.trim();

  return usePaidSearch({
    ...paidSearchOptions(trimmedDomain !== ""),
    queryKey: [
      "domain-overview",
      input.projectId,
      trimmedDomain,
      input.scope,
      input.locationCode,
    ],
    queryFn: (refresh) =>
      getDomainOverview({
        ...lookupRequest(refresh),
        data: {
          projectId: input.projectId,
          domain: trimmedDomain,
          scope: input.scope,
          locationCode: input.locationCode,
        },
      }),
    staleTime: 5 * 60_000,
  });
}

export type DomainOverview = NonNullable<
  ReturnType<typeof useDomainOverviewQuery>["data"]
>;
