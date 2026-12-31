import { z } from "zod";
import { AppError } from "@/server/lib/errors";

// Existing request builders use the v3 schema. Only Treg receives network calls.
const API_VERSION = "/v3/";
const TREG_DATAFORSEO_BASE = "https://treg.to/call/dataforseo/";
const TREG_BILLING = "https://treg.to/billing";

const tregBillingSchema = z.object({ balance_usd: z.number() });

/** What is left of the prepaid balance, in USD. Reading it is free. */
export async function fetchTregBalanceUsd(
  tregFetch: typeof fetch,
): Promise<number> {
  const response = await tregFetch(TREG_BILLING, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      `treg answered HTTP ${response.status} for the balance.`,
      { provider: "treg", providerStatus: String(response.status) },
    );
  }
  return tregBillingSchema.parse(await response.json()).balance_usd;
}

// Accept versioned operations only. Never send the team token to a caller's URL.
function tregUrlFor(path: string): string {
  if (
    !path.startsWith(API_VERSION) ||
    !/^[a-zA-Z0-9_/-]+(?:\?[^#\s]*)?$/.test(path)
  ) {
    throw new AppError(
      "DATAFORSEO_AUTH_FAILED",
      "This operation is unavailable through Treg.",
      { provider: "treg" },
    );
  }
  return TREG_DATAFORSEO_BASE + path.slice(API_VERSION.length);
}

// The refusals treg makes itself that retrying can't fix. Its 429 and 5xx
// go through the DataForSEO error ladder instead (retry later).
const TREG_REFUSAL_STATUSES = new Set([401, 402, 403, 404]);

/** A refusal treg made itself (one of TREG_REFUSAL_STATUSES), as OpenSEO's error. */
function tregRefusalError(response: Response) {
  // A refusal body can echo a query, billing data or credentials.
  const details = { provider: "treg", providerStatus: String(response.status) };
  if (response.status === 402) {
    // Out of prepaid balance: nothing was billed, and only a top-up helps.
    return new AppError(
      "TREG_NO_CREDIT",
      "Your Treg balance is empty. Check https://treg.to/app#orgs/billing.",
      details,
    );
  }
  if (response.status === 401 || response.status === 403) {
    return new AppError(
      "DATAFORSEO_AUTH_FAILED",
      "Treg refused the team token. Open Integrations → Treg and test your connection.",
      details,
    );
  }
  return new AppError(
    "TREG_UNAVAILABLE",
    "Treg does not offer this report. Check the Treg catalog for coverage.",
    details,
  );
}

/** Map the original versioned operation to the matching Treg catalog entry. */
export function createTregDataforseoFetch(
  tregFetch: typeof fetch,
): typeof fetch {
  return async (input, init) => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const response = await tregFetch(tregUrlFor(rawUrl), init);
    // treg marks its own refusals; without the header the status and body
    // are DataForSEO's (a 402 there is treg's DataForSEO account, not yours).
    // Decide from the status, not the body: a body read here can't be read
    // again downstream, and the Docker edition's runtime can't clone it.
    if (
      response.headers.get("X-Treg-Error") !== "1" ||
      !TREG_REFUSAL_STATUSES.has(response.status)
    ) {
      return response;
    }
    await response.body?.cancel();
    throw tregRefusalError(response);
  };
}
