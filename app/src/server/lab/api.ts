import { z } from "zod";
import {
  providerIds,
  providers,
  type Provider,
  type LabStatus,
  type Workspace,
} from "@/shared/lab";
import { savedSettings, updateSettings } from "./vault";
import { AppError } from "@/server/lib/errors";
import { getTregBalanceUsd } from "@/server/lib/provider-access";
import { getOptionalEnvValue } from "@/server/lib/runtime-env";

const fail = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const input = z
  .object({
    action: z.enum(["save", "remove", "test"]),
    provider: z.enum(providerIds),
    revision: z.number().int().nonnegative(),
    values: z
      .record(z.string().max(40), z.string().trim().max(2048))
      .default({}),
  })
  .strict();
const workspaceInput = z
  .object({
    mode: z.enum(["seo", "aso"]).optional(),
    onboarded: z.literal(true).optional(),
    selected_app: z.number().int().positive().optional(),
    theme: z.enum(["light", "dark", "system"]).optional(),
  })
  .strict();
function firstKey(id: Provider) {
  return Object.keys(providers[id].fields)[0];
}
function isManaged(env: Env, id: Provider) {
  return Boolean(Reflect.get(env, firstKey(id)));
}

async function labStatus(env: Env) {
  if (!env.BETTER_AUTH_URL)
    return fail("Configure the public origin first.", 503);
  const [workspace, rows, grants, publishing, searchProvider] =
    await Promise.all([
      env.DB.prepare(
        "SELECT mode,onboarded,selected_app,theme FROM lab_workspace WHERE id=1",
      ).first<Workspace>(),
      env.DB.prepare("SELECT name,updated,verified_at FROM lab_settings").all<{
        name: string;
        updated: number;
        verified_at: number | null;
      }>(),
      env.DB.prepare(
        "SELECT provider_id AS provider,created_at AS since,refresh_token_expires_at AS expires,(refresh_token IS NOT NULL) AS canRefresh FROM account WHERE provider_id IN ('google-search-console','google-analytics')",
      ).all<LabStatus["grants"][number]>(),
      getOptionalEnvValue("GOOGLE_PUBLISHING"),
      getOptionalEnvValue("SERP_PROVIDER"),
    ]);
  if (!workspace)
    return fail("Apply the database migrations to finish setup.", 503);
  const flags = Object.fromEntries(
    providerIds.map((id) => {
      const row = rows.results.find((r) => r.name === id);
      const revision = row?.updated ?? 0;
      const verified =
        id === "google"
          ? grants.results.some(
              (g) =>
                g.canRefresh && (g.expires === null || g.expires > Date.now()),
            )
          : !!row?.verified_at;
      const managed = isManaged(env, id);
      return [
        id,
        {
          configured: managed || revision > 0,
          managed,
          revision,
          verified: verified && (id === "google" || !managed),
        },
      ];
    }),
  );
  return Response.json({
    workspace,
    providers: flags,
    origin: new URL(env.BETTER_AUTH_URL).origin,
    grants: grants.results,
    searchProvider: searchProvider === "cloro" ? "cloro" : "treg",
    publishing: publishing ?? "unknown",
  });
}

async function configureWorkspace(env: Env, body: unknown) {
  const parsed = workspaceInput.safeParse(body);
  if (!parsed.success) return fail("Check the selected workspace and theme.");
  const w = parsed.data;
  if (
    w.selected_app &&
    !(await env.DB.prepare("SELECT id FROM aso_apps WHERE id=?")
      .bind(w.selected_app)
      .first())
  )
    return fail("Choose an app you track.");
  await env.DB.prepare(
    "UPDATE lab_workspace SET mode=coalesce(?,mode),onboarded=coalesce(?,onboarded),selected_app=coalesce(?,selected_app),theme=coalesce(?,theme) WHERE id=1",
  )
    .bind(
      w.mode ?? null,
      w.onboarded ? 1 : null,
      w.selected_app ?? null,
      w.theme ?? null,
    )
    .run();
  return Response.json({ ok: true });
}

function credentials(id: Provider, values: Record<string, string>) {
  const fields: Record<string, string> = {};
  for (const name of Object.keys(providers[id].fields)) {
    const value = values[name];
    if (!value || /\p{Cc}/u.test(value)) return null;
    fields[name] = value;
  }
  if (
    id === "google" &&
    (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(fields.GOOGLE_CLIENT_ID) ||
      !["testing", "production", "internal", "unknown"].includes(
        fields.GOOGLE_PUBLISHING,
      ))
  )
    return null;
  if (id === "cloro" && !["cloro", "treg"].includes(fields.SERP_PROVIDER))
    return null;
  if (id === "openrouter" && !/^[\w./:-]+$/.test(fields.OPENROUTER_MODEL))
    return null;
  return fields;
}

async function testConnection(id: Provider) {
  const key = await getOptionalEnvValue(firstKey(id));
  if (!key) return fail("Save this integration first.");
  if (id === "google") {
    if (
      !(await getOptionalEnvValue("GOOGLE_CLIENT_SECRET")) ||
      !key.endsWith(".apps.googleusercontent.com")
    )
      return fail("Check the Google web client ID and secret.");
    return Response.json({
      message:
        "Client format and encrypted storage checked. Connect Search Console or Analytics to verify consent, the secret and the redirect URI with Google.",
    });
  }
  if (id === "treg") {
    try {
      const balance = await getTregBalanceUsd();
      if (balance == null) return fail("Save a Treg team token first.");
      const note =
        balance <= 0
          ? " Add credit in Treg billing before running paid searches."
          : "";
      return Response.json({
        message: `Connected. Team balance $${balance.toFixed(2)} USD.${note}`,
      });
    } catch (error) {
      const status =
        error instanceof AppError ? error.details?.providerStatus : undefined;
      if (status === "401" || status === "403")
        return fail(
          "Treg rejected this token. Check the selected team and replace the token in API Keys.",
          422,
        );
      if (status === "402")
        return fail("Check the team balance in Treg billing.", 422);
      if (status === "429")
        return fail("Treg rate limit reached. Wait before retrying.", 429);
      return fail(
        "Treg could not confirm the balance. Retry in a few minutes.",
        502,
      );
    }
  }
  const sources = {
    cloro: "https://api.cloro.dev/v1/credits",
    openrouter: "https://openrouter.ai/api/v1/key",
    context: "https://api.context.dev/v1/org/logs?page=1&limit=1",
    maps: "https://tile.googleapis.com/v1/createSession",
  };
  const headers = new Headers();
  if (id === "maps") {
    headers.set("X-Goog-Api-Key", key);
    headers.set("Content-Type", "application/json");
  } else headers.set("Authorization", "Bearer " + key);
  try {
    const response = await fetch(sources[id], {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
      ...(id === "maps"
        ? {
            method: "POST",
            body: JSON.stringify({
              mapType: "roadmap",
              language: "en-US",
              region: "US",
            }),
          }
        : {}),
    });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 429)
        return fail("Rate limit reached. Wait before retrying.", 429);
      return fail(
        "The provider rejected the request. Check the key, permissions and plan.",
        422,
      );
    }
    await response.body?.cancel();
    return Response.json({ message: "The provider accepted this connection." });
  } catch {
    return fail("Provider unavailable. Retry in a few minutes.", 502);
  }
}

async function configureProvider(env: Env, body: unknown) {
  const parsed = input.safeParse(body);
  if (!parsed.success) return fail("Check the selected integration.");
  const { provider: id, action, values, revision } = parsed.data;
  const conflict = "The settings changed in another tab. Reload and try again.";
  if (action === "test") {
    const response = await testConnection(id);
    if (id !== "google" && !isManaged(env, id) && revision) {
      // A late response cannot verify a replacement credential.
      const saved = await env.DB.prepare(
        "UPDATE lab_settings SET verified_at=? WHERE name=? AND updated=?",
      )
        .bind(response.ok ? Date.now() : null, id, revision)
        .run();
      if (!saved.meta.changes) return fail(conflict, 409);
    }
    return response;
  }
  if (
    id === "treg" &&
    action === "save" &&
    /^(?:Bearer\s|X-Treg-Token\s*:|Authorization\s*:)/i.test(
      values.TREG_API_TOKEN ?? "",
    )
  )
    return fail(
      "Paste just the team token from Treg API Keys. Remove the header or Bearer prefix.",
    );
  if (isManaged(env, id))
    return fail(
      "This provider is managed by the operator. Update the server setting.",
      409,
    );
  const saved = await savedSettings(env, id);
  if (saved.revision !== revision) return fail(conflict, 409);
  const data =
    action === "save" ? credentials(id, { ...saved.values, ...values }) : null;
  if (action === "save" && !data)
    return fail(
      id === "google"
        ? "Check the client ID, secret and publishing status. Use a Web application client ending in .apps.googleusercontent.com."
        : "Check the required fields for this provider.",
    );
  if (
    id === "google" &&
    data &&
    data.GOOGLE_CLIENT_ID !== saved.values.GOOGLE_CLIENT_ID &&
    !values.GOOGLE_CLIENT_SECRET
  )
    return fail("Provide the matching secret for this client ID.");
  if (
    id === "google" &&
    (!data || data.GOOGLE_CLIENT_ID !== saved.values.GOOGLE_CLIENT_ID)
  ) {
    const grant = await env.DB.prepare(
      "SELECT 1 FROM account WHERE provider_id IN ('google-search-console','google-analytics') LIMIT 1",
    ).first();
    if (grant)
      return fail(
        "Disconnect Google accounts in Settings first. Changing the client would break existing connections.",
        409,
      );
  }
  if (!(await updateSettings(env, id, data, revision)))
    return fail(conflict, 409);
  return Response.json({
    message: !data
      ? "Credentials removed."
      : id === "treg"
        ? "Token saved. Choose Test connection to check the team balance for free."
        : "Settings saved.",
  });
}

export async function labApi(request: Request, env: Env) {
  const path = new URL(request.url).pathname;
  if (path === "/api/lab" && request.method === "GET") return labStatus(env);
  if (request.method !== "POST") return fail("Method not allowed.", 405);
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    Number(request.headers.get("content-length")) > 8192
  )
    return fail("Send a small JSON request.", 400);
  const body: unknown = await request.json().catch(() => null);
  if (path === "/api/lab/workspace") return configureWorkspace(env, body);
  if (path === "/api/lab/providers") return configureProvider(env, body);
  return fail("Not found.", 404);
}
