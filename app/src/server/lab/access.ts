import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import page from "./login.html?raw";
import { requestWithPublicOrigin } from "@/server/mcp/public-origin";

export type AccessEnv = Pick<
  Env,
  | "DB"
  | "AUTH_MODE"
  | "BETTER_AUTH_URL"
  | "BETTER_AUTH_SECRET"
  | "OWNER_DIGEST"
  | "MCP_DIGEST"
>;
const week = 7 * 86400;
const buildId = import.meta.env.BUILD_ID ?? "development";
const cookieName = "__Host-ranklab";
const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000",
};

const digest = async (value: string) =>
  Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
  ).toString("hex");

async function matches(value: string, hash: string | undefined) {
  return (
    !!hash &&
    /^[a-f0-9]{64}$/.test(hash) &&
    /^[a-f0-9]{64}$/.test(value) &&
    timingSafeEqual(Buffer.from(await digest(value)), Buffer.from(hash))
  );
}

function login(status = 200, notice = "") {
  return new Response(
    page.replace(
      "<!-- notice -->",
      notice ? `<p role="alert">${notice}</p>` : "",
    ),
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      },
    },
  );
}

function redirect(location: string, cookie?: string) {
  const headers = new Headers({ Location: location });
  if (cookie !== undefined)
    headers.set(
      "Set-Cookie",
      `${cookieName}=${cookie}; Max-Age=${cookie ? 2 * week : 0}; Path=/; Secure; HttpOnly; SameSite=Lax`,
    );
  return new Response(null, { status: 303, headers });
}

async function startSession(request: Request, env: AccessEnv) {
  const ip = request.headers.get("cf-connecting-ip") || "self-host";
  const now = Math.floor(Date.now() / 1000);
  const bucket = await digest(env.OWNER_DIGEST + ip + Math.floor(now / 600));
  const attempts = await env.DB.prepare(
    "SELECT attempts FROM lab_login_limits WHERE bucket=?",
  )
    .bind(bucket)
    .first<number>("attempts");
  if ((attempts ?? 0) >= 8)
    return login(429, "Too many attempts. Try again in ten minutes.");
  if (
    !request.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded") ||
    Number(request.headers.get("content-length")) > 512
  )
    return login(400, "Submit the sign-in form again.");
  const key = (
    new URLSearchParams(await request.text()).get("key") ?? ""
  ).trim();
  if (!(await matches(key, env.OWNER_DIGEST))) {
    await env.DB.prepare(
      "INSERT INTO lab_login_limits (bucket,attempts,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1",
    )
      .bind(bucket, now + 600)
      .run();
    return login(
      401,
      "That key didn’t work. Check the owner key for this installation.",
    );
  }
  const session = Buffer.from(
    crypto.getRandomValues(new Uint8Array(32)),
  ).toString("hex");
  await env.DB.prepare("INSERT INTO lab_sessions (hash,expires) VALUES (?,?)")
    .bind(await digest(session + env.OWNER_DIGEST), now + 2 * week)
    .run();
  return redirect("/", session);
}

const error = (status: number, message: string) =>
  Response.json({ error: message }, { status });
async function guarded(
  request: Request,
  env: AccessEnv,
  next: (request: Request) => Promise<Response>,
) {
  const { pathname, origin } = new URL(request.url);
  if (
    !env.OWNER_DIGEST ||
    !env.BETTER_AUTH_SECRET ||
    !env.BETTER_AUTH_URL ||
    !env.DB ||
    env.AUTH_MODE !== "local_noauth"
  )
    return error(
      503,
      "Installation incomplete. Check your deployment secrets.",
    );
  if (origin !== new URL(env.BETTER_AUTH_URL).origin)
    return error(403, "Use the configured application URL.");
  if (pathname === "/api/health" && request.method === "GET")
    return Response.json(
      { status: "ok" },
      {
        headers: {
          "X-OpenRankLab-Build": buildId,
        },
      },
    );
  if (pathname === "/mcp" || pathname === "/aso/mcp") {
    if (
      request.headers.has("origin") &&
      request.headers.get("origin") !== origin
    )
      return error(403, "Origin refused.");
    const bearer = request.headers
      .get("authorization")
      ?.match(/^Bearer ([0-9a-f]{64})$/i);
    if (!bearer || !(await matches(bearer[1], env.MCP_DIGEST)))
      return error(401, "MCP key required.");
    return next(request);
  }
  const get = request.method === "GET" || request.method === "HEAD";
  if (!get && request.headers.get("origin") !== origin)
    return error(403, "Reload this page before trying again.");
  if (pathname === "/login" && request.method === "POST")
    return startSession(request, env);
  const cookie = request.headers
    .get("Cookie")
    ?.match(/(?:^|;\s*)__Host-ranklab=([a-f0-9]{64})(?:;|$)/)?.[1];
  const hash = cookie ? await digest(cookie + env.OWNER_DIGEST) : null;
  if (pathname === "/logout" && request.method === "POST") {
    if (hash)
      await env.DB.prepare("DELETE FROM lab_sessions WHERE hash=?")
        .bind(hash)
        .run();
    return redirect("/login", "");
  }
  const active =
    hash &&
    (await env.DB.prepare(
      "SELECT 1 FROM lab_sessions WHERE hash=? AND expires>unixepoch()",
    )
      .bind(hash)
      .first());
  if (pathname === "/login") return active ? redirect("/") : login();
  if (!active) {
    if (
      get &&
      request.headers.get("Accept")?.includes("text/html") &&
      !pathname.startsWith("/api/")
    )
      return redirect("/login");
    return error(401, "Sign in to OpenRankLab.");
  }
  // The upstream account hook also probes delegated installations.
  if (pathname === "/api/auth/get-session" && get) return Response.json(null);
  if (
    /^\/(?:api\/(?:auth|standalone|sign-up-status)|sign-up|sign-in|forgot-password|reset-password|accept-invitation)(?:\/|$)/.test(
      pathname,
    )
  )
    return error(404, "Not found.");
  if (request.headers.get("sec-fetch-site") === "cross-site" && !get)
    return error(403, "Cross-site request refused.");
  return next(request);
}

export async function ownerAccess(
  request: Request,
  env: AccessEnv,
  next: (request: Request) => Promise<Response>,
) {
  let response: Response;
  try {
    response = await guarded(requestWithPublicOrigin(request), env, next);
  } catch {
    response = error(
      500,
      "OpenRankLab could not finish this request. Retry or check the installation.",
    );
  }
  if (response.status === 101) return response;
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(privateHeaders))
    headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}
