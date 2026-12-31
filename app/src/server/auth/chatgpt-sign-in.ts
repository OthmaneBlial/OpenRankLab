import { APIError, getOAuthState } from "better-auth/api";
import { validateAuthorizationCode } from "better-auth/oauth2";
import { genericOAuth } from "better-auth/plugins";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { isHostedAuthMode } from "@/lib/auth-mode";
import { FeatureFlag, isFeatureFlagOn } from "@/server/lib/featureFlags";
import {
  CHATGPT_EMAIL_NOT_VERIFIED_CODE,
  CHATGPT_PROVIDER_ID,
} from "@/shared/chatgpt-sign-in";

// OpenAI's production OpenID configuration, as published at
// https://auth.openai.com/.well-known/openid-configuration.
const ISSUER = "https://auth.openai.com";
const AUTHORIZATION_URL = `${ISSUER}/api/accounts/authorize`;
const TOKEN_URL = `${ISSUER}/api/accounts/oauth/token`;
const jwks = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`));

/** The Better Auth route OpenAI redirects back to, as hooks see it. */
const CALLBACK_PATH = "/callback/:id";

const identitySchema = z.object({
  sub: z.string().min(1),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
  picture: z.string().optional(),
});

const stateSchema = z.object({ idTokenNonce: z.string().min(1) });

type ChatGptEnv = {
  OPENAI_SIWC_CLIENT_ID?: string;
  OPENAI_SIWC_CLIENT_SECRET?: string;
};

/**
 * Whether Sign in with ChatGPT is on: the button shows and the server takes
 * its sign-ins. Production (the only place with feature flags) also needs its
 * flag on; local and preview builds need only a client ID.
 */
export async function isChatGptSignInOffered(
  env: ChatGptEnv & { AUTH_MODE?: string; FLAGS?: unknown },
): Promise<boolean> {
  if (!isHostedAuthMode(env.AUTH_MODE)) return false;
  if (!env.OPENAI_SIWC_CLIENT_ID?.trim()) return false;
  return !env.FLAGS || isFeatureFlagOn(FeatureFlag.ChatGptSignIn);
}

/**
 * Refuses to start or finish a ChatGPT sign-in while it is off, so hiding the
 * button is not the only thing keeping people out.
 */
export async function assertChatGptSignInOffered(
  env: Parameters<typeof isChatGptSignInOffered>[0],
  ctx: { path?: string; body?: unknown; params?: unknown },
) {
  const provider = z.literal(CHATGPT_PROVIDER_ID);
  const isChatGpt =
    (ctx.path === "/sign-in/social" &&
      z.object({ provider }).safeParse(ctx.body).success) ||
    (ctx.path === CALLBACK_PATH &&
      z.object({ id: provider }).safeParse(ctx.params).success);
  if (isChatGpt && !(await isChatGptSignInOffered(env))) {
    throw new APIError("NOT_FOUND");
  }
}

/**
 * "Continue with ChatGPT": OpenID Connect with PKCE against OpenAI. Optional:
 * with no client ID there is no plugin, and the sign-in pages show no button.
 * A client OpenAI registered as confidential also has a secret; a public one
 * has none.
 */
export function chatGptSignInPlugins(env: ChatGptEnv) {
  const clientId = env.OPENAI_SIWC_CLIENT_ID?.trim();
  if (!clientId) return [];
  const clientSecret = env.OPENAI_SIWC_CLIENT_SECRET?.trim() || undefined;

  return [
    genericOAuth({
      config: [
        {
          providerId: CHATGPT_PROVIDER_ID,
          clientId,
          clientSecret,
          authorizationUrl: AUTHORIZATION_URL,
          tokenUrl: TOKEN_URL,
          discoveryUrl: ISSUER + "/.well-known/openid-configuration",
          requireIdTokenVerification: true,
          scopes: ["openid", "profile", "email"],
          pkce: true,
          // Better Auth binds the nonce to server-side state. Keep only the
          // verified identity, never the upstream sign-in tokens.
          getToken: async ({ code, redirectURI, codeVerifier }) => {
            const tokens = await validateAuthorizationCode({
              code,
              codeVerifier,
              redirectURI,
              options: { clientId, clientSecret },
              tokenEndpoint: TOKEN_URL,
              // The secret travels only in the Basic header.
              authentication: clientSecret ? "basic" : "post",
              additionalParams: { client_id: clientId },
            });
            if (!tokens.idToken) {
              throw new Error("OpenAI returned no ID token");
            }
            const { payload } = await jwtVerify(tokens.idToken, jwks, {
              issuer: ISSUER,
              audience: clientId,
              algorithms: ["RS256"],
              requiredClaims: ["sub", "exp", "iat"],
              clockTolerance: 5,
            });
            const state = stateSchema.safeParse(await getOAuthState());
            if (!state.success || payload.nonce !== state.data.idTokenNonce) {
              throw new Error("The ChatGPT ID token nonce did not match");
            }
            return { raw: payload };
          },
          getUserInfo: async (tokens) => {
            const identity = identitySchema.safeParse(tokens.raw);
            if (!identity.success || identity.data.email_verified !== true)
              return null;
            const { sub, email, email_verified, name, picture } = identity.data;
            return {
              id: sub,
              sub,
              email,
              // Better Auth links this sign-in to an existing account with
              // the same email only when this is true.
              emailVerified: email_verified,
              // The same fallback the email sign-up form uses.
              name: name || email?.split("@")[0] || "OpenSEO User",
              image: picture,
            };
          },
        },
      ],
    }),
  ];
}

/**
 * Refuses a new account for a ChatGPT address OpenAI has not verified. An
 * email sign-up verifies the address before its first session; without this,
 * someone could open an account on another person's address and still hold a
 * ChatGPT sign-in to it after that person takes the account over with a
 * password reset.
 */
export function assertChatGptSignUpEmailVerified(
  user: { emailVerified?: boolean },
  path: string | undefined,
) {
  if (path === CALLBACK_PATH && !user.emailVerified) {
    // Better Auth redirects to the error page with this as the code.
    throw new APIError("BAD_REQUEST", {
      message: CHATGPT_EMAIL_NOT_VERIFIED_CODE,
    });
  }
}
