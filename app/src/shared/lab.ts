export const PROJECT_URL = "https://github.com/OthmaneBlial/OpenRankLab";

export const providers = {
  google: {
    name: "Google Cloud",
    description:
      "Use your own OAuth client for Search Console and Google Analytics 4.",
    link: "https://console.cloud.google.com/auth/clients",
    pricing: "No paid plan required for these read-only connections.",
    setup:
      "Create a dedicated Web application client. Add both redirect URLs exactly as shown in the Google Cloud guide. Use a separate project for this installation.",
    fields: {
      GOOGLE_CLIENT_ID: "Client ID",
      GOOGLE_CLIENT_SECRET: "Client secret",
      GOOGLE_PUBLISHING: "Publishing status",
    },
  },
  treg: {
    name: "Treg",
    description:
      "Research keywords, backlinks, domains and rankings with one prepaid team token.",
    link: "https://treg.to/app#orgs/billing",
    pricing:
      "Prepaid per call. Checking the balance is free. Mobile research uses no Treg credit.",
    setup:
      "Select your team and check its balance in Billing. In API Keys, create a token named OpenRankLab. Paste it below, save and test the connection. Confirm the displayed USD balance matches your team before running a paid search.",
    fields: { TREG_API_TOKEN: "Team token" },
  },
  cloro: {
    name: "Cloro",
    description:
      "Use an alternate search provider for supported result pages and rank checks.",
    link: "https://cloro.com/docs/api-reference/endpoint/get-credits",
    pricing:
      "Uses provider credits for searches. The balance check does not run a search.",
    setup:
      "Create a Cloro key. Choose Cloro for supported results only if you want to use its credits. Other research uses Treg.",
    fields: { CLORO_API_KEY: "API key", SERP_PROVIDER: "Search provider" },
  },
  openrouter: {
    name: "OpenRouter",
    description: "Generate research ideas and run AI visibility analysis.",
    link: "https://openrouter.ai/keys",
    pricing:
      "Each model has its own price and usage limits. Check before running an analysis.",
    setup:
      "Create a key with a spending limit. Choose an available model ID. Use openrouter/free for free routing where supported.",
    fields: { OPENROUTER_API_KEY: "API key", OPENROUTER_MODEL: "Model ID" },
  },
  context: {
    name: "Context.dev",
    description: "Render JavaScript-heavy sites and run optional web research.",
    link: "https://www.context.dev/",
    pricing:
      "Rendering and research use credits. The test only checks access to the request log.",
    setup:
      "Create a dedicated key in the Context dashboard. Standard HTML site audits work without this key.",
    fields: { CONTEXT_API_KEY: "API key" },
  },
  maps: {
    name: "Google Maps",
    description: "Add map tiles to local search grids and exported reports.",
    link: "https://console.cloud.google.com/apis/library/tile.googleapis.com",
    pricing:
      "Requires a billing-enabled Google project. Check your quotas and pricing before testing.",
    setup:
      "Enable Map Tiles API only if you have approved billing. Restrict a server key to that API and set a quota. The test creates a map session.",
    fields: { GOOGLE_MAPS_API_KEY: "Map Tiles API key" },
  },
} as const;
export type Provider = keyof typeof providers;
export const providerIds = [
  "google",
  "treg",
  "cloro",
  "openrouter",
  "context",
  "maps",
] as const satisfies readonly Provider[];
export type Workspace = {
  mode: "seo" | "aso";
  onboarded: number;
  selected_app: number | null;
  theme: "light" | "dark" | "system";
};
export type ProviderStatus = {
  configured: boolean;
  revision: number;
  managed: boolean;
  verified: boolean;
};
export type LabStatus = {
  workspace: Workspace;
  providers: Record<Provider, ProviderStatus>;
  origin: string;
  publishing: string;
  searchProvider: string;
  grants: {
    provider: string;
    since: number;
    expires: number | null;
    canRefresh: number;
  }[];
};
