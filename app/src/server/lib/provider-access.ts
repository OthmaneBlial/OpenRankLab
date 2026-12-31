import {
  ConfigurationError,
  integrationFetch,
  integrationStatus,
} from "@every-app/sdk/server";
import { isEveryAppAuthMode } from "@/lib/auth-mode";
import { AppError } from "@/server/lib/errors";
import {
  createTregDataforseoFetch,
  fetchTregBalanceUsd,
} from "@/server/lib/dataforseo/treg";
import { gatewayCallFor } from "@/server/lib/gateway-attribution";
import { DATAFORSEO_NOT_SET_UP_MESSAGE } from "@/shared/gateway-setup-messages";
import { getOptionalEnvValue, getWorkersEnv } from "@/server/lib/runtime-env";

// Market-data calls use the upstream schema and go exclusively through Treg.
async function isBehindEveryAppGateway(): Promise<boolean> {
  return isEveryAppAuthMode(await getOptionalEnvValue("AUTH_MODE"));
}

async function gatewayEnv(): Promise<object> {
  return (await getWorkersEnv()) ?? {};
}

function withHeader(name: string, value: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set(name, value);
    // Manual mode blocks credential forwarding on both Workers and standalone.
    return fetch(input, { ...init, headers, redirect: "manual" });
  };
}

type GatewayProvider = "treg" | "context";

type OpenSeoProvider = "dataforseo" | "context";

/**
 * The gateway's fetch for a capability, or null without its binding. Whose
 * call it is: gateway-attribution.ts.
 */
async function gatewayFetch(provider: GatewayProvider) {
  const env = await gatewayEnv();
  try {
    return integrationFetch({ env, provider, for: gatewayCallFor() });
  } catch (error) {
    // No gateway binding (and in local dev, no key in .dev.vars). A call that
    // says nobody's (AttributionError) is a bug, so it is thrown.
    if (error instanceof ConfigurationError) return null;
    throw error;
  }
}

async function ownTregFetch(): Promise<typeof fetch | null> {
  const tregKey = await getOptionalEnvValue("TREG_API_TOKEN");
  return tregKey ? withHeader("X-Treg-Token", tregKey) : null;
}

/** Whether paid lookups here come out of this deployment's own treg credit. */
export async function spendsOwnTregCredit(): Promise<boolean> {
  return !(await isBehindEveryAppGateway()) && (await ownTregFetch()) !== null;
}

/** The treg balance in USD, or null when this deployment doesn't spend one. */
export async function getTregBalanceUsd(): Promise<number | null> {
  if (await isBehindEveryAppGateway()) return null;
  const tregFetch = await ownTregFetch();
  return tregFetch ? fetchTregBalanceUsd(tregFetch) : null;
}

export async function getDataforseoFetch(): Promise<typeof fetch> {
  const tregFetch = (await isBehindEveryAppGateway())
    ? await gatewayFetch("treg")
    : await ownTregFetch();
  if (!tregFetch)
    throw new AppError("DATAFORSEO_AUTH_FAILED", DATAFORSEO_NOT_SET_UP_MESSAGE);
  return createTregDataforseoFetch(tregFetch);
}

/** A fetch that reaches Context.dev authenticated, or null without a key. */
export async function getContextFetch(): Promise<typeof fetch | null> {
  if (await isBehindEveryAppGateway()) return gatewayFetch("context");
  const apiKey = await getOptionalEnvValue("CONTEXT_API_KEY");
  return apiKey ? withHeader("Authorization", `Bearer ${apiKey}`) : null;
}

/** A fetch that reaches cloro.dev authenticated, or null without a key. */
export async function getCloroFetch(): Promise<typeof fetch | null> {
  const apiKey = await getOptionalEnvValue("CLORO_API_KEY");
  return apiKey ? withHeader("Authorization", `Bearer ${apiKey}`) : null;
}

/** Whether cloro.dev is configured for this deployment. */
export async function hasCloroAccess(): Promise<boolean> {
  return Boolean(await getOptionalEnvValue("CLORO_API_KEY"));
}

export async function hasProviderAccess(
  provider: OpenSeoProvider,
): Promise<boolean> {
  if (await isBehindEveryAppGateway()) {
    return (
      await integrationStatus({
        env: await gatewayEnv(),
        provider: provider === "context" ? "context" : "treg",
        for: gatewayCallFor(),
      })
    ).ready;
  }
  return Boolean(
    await getOptionalEnvValue(
      provider === "context" ? "CONTEXT_API_KEY" : "TREG_API_TOKEN",
    ),
  );
}

export function hasDataforseoAccess(): Promise<boolean> {
  return hasProviderAccess("dataforseo");
}
