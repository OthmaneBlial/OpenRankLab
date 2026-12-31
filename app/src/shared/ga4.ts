import { PROJECT_URL } from "./lab";

/** Better Auth provider ID for the dedicated Google Analytics grant. */
export const GA4_OAUTH_PROVIDER_ID = "google-analytics";

export const GA4_DATA_SCOPE =
  "https://www.googleapis.com/auth/analytics.readonly";

export const GA4_OAUTH_SCOPES = ["openid", "email", GA4_DATA_SCOPE] as const;

export const GA4_SELF_HOSTED_SETUP_DOCS_URL = `${PROJECT_URL}#google-analytics-4`;
