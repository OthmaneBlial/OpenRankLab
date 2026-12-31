import { requireCostApproval } from "@/server/lib/costApproval";
import {
  GOOGLE_ADS_LIVE_TASK_USD,
  labsUsd,
} from "@/server/lib/dataforseo/pricing";
import { getKeywordDataProvider } from "@/shared/keyword-locations";
import type { ResolvedResearchKeywordsInput } from "@/types/schemas/keywords";
import type { EnrichedKeyword } from "./helpers";

export type KeywordSource = "related" | "suggestions" | "ideas";
export type KeywordMode = "auto" | KeywordSource;
/**
 * Where research rows actually came from. "google_ads" is not requestable as
 * a mode (it's the automatic source for countries Labs doesn't support), and
 * "blended" is auto mode's suggestions + ideas mix.
 */
export type ResearchSource = KeywordSource | "google_ads" | "blended";

export const MIN_NON_SEED_FOR_AUTO = 5;

export function countNonSeedKeywords(
  rows: EnrichedKeyword[],
  seedKeyword: string,
): number {
  const normalizedSeed = seedKeyword.trim().toLowerCase();
  return rows.filter((row) => row.keyword !== normalizedSeed).length;
}

/** The most one national search spends, with the related keywords fallback. */
function researchUsd(input: ResolvedResearchKeywordsInput): number {
  if (getKeywordDataProvider(input.locationCode) === "google_ads")
    return GOOGLE_ADS_LIVE_TASK_USD;
  const full = labsUsd(input.resultLimit, input.clickstream);
  return (input.mode ?? "auto") === "auto"
    ? 2 * labsUsd(Math.ceil(input.resultLimit / 2), input.clickstream) + full
    : full;
}

/**
 * A local search prices its national part here and its own Google Ads call
 * with it, since the two run one after the other.
 */
export function requireResearchApproval(
  input: ResolvedResearchKeywordsInput,
  forLocalVolume: boolean,
) {
  return requireCostApproval(
    researchUsd(input) + (forLocalVolume ? GOOGLE_ADS_LIVE_TASK_USD : 0),
  );
}
