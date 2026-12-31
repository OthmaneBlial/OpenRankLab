import { AppError } from "@/server/lib/errors";
import { fetchSerpLocationsForCountry } from "./serp-locations";
import { isSupportedLocationCode } from "@/shared/keyword-locations";

// Treg offers the free location list, but no sandbox. Never substitute a live
// search when checking a location. Reuse the exact list the selector offers.
export async function assertSerpLocationNameAccepted(input: {
  locationName: string;
  countryCode: string;
}): Promise<void> {
  const available = await fetchSerpLocationsForCountry(input.countryCode).catch(
    () => null,
  );
  // A missing connection or temporary outage must not block saving a tracker.
  if (
    !available?.length ||
    available.some((r) => r.locationName === input.locationName)
  )
    return;
  throw new AppError(
    "VALIDATION_ERROR",
    "Choose a location from the market list. For MCP, call search_serp_locations and copy the returned locationName exactly.",
  );
}

// Country codes use the 2xxx range. Preserve legacy city and region codes
// outside that range when the tracker has no name to look up.
export function isSerpLocationCodeRejected(code: number): boolean {
  return code >= 2000 && code < 3000 && !isSupportedLocationCode(code);
}
