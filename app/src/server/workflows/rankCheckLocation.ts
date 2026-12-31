import type { WorkflowStep } from "cloudflare:workers";
import { failRunIfActive } from "@/server/features/rank-tracking/services/rankCheckRunGuards";
import { isSerpLocationCodeRejected } from "@/server/lib/dataforseo/serp-location-validate";
import { isSupportedLocationCode } from "@/shared/keyword-locations";
import { rankCheckUnsupportedLocationError } from "@/shared/rank-tracking";
import { pgStep } from "@/server/workflows/pgStep";

// The probe is free and failing the run is idempotent, so the step can repeat.
const STEP_CONFIG = {
  retries: { limit: 2, delay: "10 seconds" as const },
  timeout: "2 minutes" as const,
};

/**
 * Skip unsupported countries before submitting a paid task. A named location
 * is checked against the selected market when the tracker is saved.
 */
export async function failRunOnUnsupportedLocation(
  step: WorkflowStep,
  input: {
    runId: string;
    locationCode: number;
    languageCode: string;
    locationName?: string;
  },
): Promise<boolean> {
  if (input.locationName || isSupportedLocationCode(input.locationCode)) {
    return false;
  }
  return pgStep(step, "check-location", STEP_CONFIG, async () => {
    const rejected = isSerpLocationCodeRejected(input.locationCode);
    if (!rejected) return false;
    console.warn(
      `[rank-check] ${input.runId} not started: location_code ${input.locationCode} is not supported`,
    );
    await failRunIfActive(
      input.runId,
      rankCheckUnsupportedLocationError(input.locationCode),
    );
    return true;
  });
}
