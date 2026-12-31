# How OpenRankLab fits together

[Feature coverage](FEATURE_PARITY.md) · [Running the app](HOSTING.md) · [Operations](OPERATIONS.md)

The [main Worker](../app/src/server.ts) runs one owner-protected installation. The public source contains no preconnected accounts. Website analysis comes from OpenSEO. The OpenASO interface, keyword scoring, listing feedback, developer discovery and review analysis come from the original mobile project.

```mermaid
flowchart LR
  Browser --> Assets["Static assets"]
  Browser --> Guard["Owner session"]
  Client["MCP client"] --> Key["MCP key"]
  Guard --> SEO["Website SEO"]
  Guard --> ASO["Mobile ASO"]
  Guard --> Setup["Integration settings"]
  Key --> SEO
  Key --> ASO
  SEO --> D1[(D1)]
  ASO --> D1
  Setup --> D1
  SEO --> Providers["Google, Treg and optional APIs"]
  ASO --> Stores["Public store services"]
  Cron --> Workflows
  Cron --> ASO
  SEO --> Workflows
  Workflows --> Audit["Private audit Worker"]
  Audit --> Scratch["Per-audit Durable Object"]
  Workflows --> D1
  Audit --> D1
```

## Entry points

| Route | Implementation | Access |
| --- | --- | --- |
| `/login`, `/logout` | [Owner access](../app/src/server/lab/access.ts) | Private key sign-in and session revocation |
| `/api/health` | [Health response](../app/src/server/lab/access.ts) | Public status and build time only |
| `/welcome` and `/integrations` | [Routes](../app/src/routes/) and [guide content](../app/src/shared/setup.ts) | Owner |
| `/api/lab` | [Workspace and provider settings](../app/src/server/lab/api.ts) | Owner. Saved secrets never appear in status responses |
| `/p/…` | [SEO services](../app/src/server/features/) and [server functions](../app/src/serverFunctions/) | Owner and project access checks |
| `/api/gsc/oauth/callback`, `/api/ga4/oauth/callback` | [OAuth](../app/src/server/features/google/googleOAuth.ts) | Owner, short-lived single-use state and PKCE |
| `/aso` and `/api/aso/…` | [Mobile client](../app/src/client/aso/) and [API](../app/src/server/aso/api.mjs) | Owner |
| `/mcp` and `/aso/mcp` | [SEO tools](../app/src/server/mcp/) and [ASO tools](../app/src/server/aso/mcp.mjs) | Separate bearer key |

The underlying SEO engine maps approved requests to a single internal identity. Its `local_noauth` setting is internal to that engine. The outer guard must remain in front of every private route. It validates the configured origin, failed login limits, session digests and state-changing requests. There is no public owner-claim flow.

## Data ownership

- The [D1 migrations](../app/drizzle/sqlite/) retain the original SEO tables. [OpenRankLab tables](../app/drizzle/sqlite/0085_openranklab.sql) hold owner sessions, encrypted provider settings, the last workspace, stored objects and the mobile portfolio. The [login limits](../app/drizzle/sqlite/0086_login_limits.sql) expire. Only the operator's installation has live data.
- Browser preferences can hold a last project ID or theme. Server-side settings preserve workspace state between browsers. Website selection is limited to accessible, active projects. Saved provider secrets use [authenticated encryption](../app/src/server/lab/vault.ts) and version checks. Preserve the installation's encryption key.
- Google consent is per service. The [account service](../app/src/server/features/google/GoogleAccountService.ts) checks for other grants before revocation. An omitted refresh token during reauthorization preserves the existing token. A stale renewal cannot overwrite a newer refresh token. The app requests fresh access on demand. See the [Google connection guide](../README.md#google-cloud).
- The public store [transport](../app/vendor/store.js) allows specific HTTPS hosts and validates redirects. [Cache entries](../app/src/server/aso/cache.mjs) store public responses under opaque keys. App selections and keyword history stay in D1.
- [Report storage](../app/src/db/objects.ts) uses D1 chunks and atomic batches when an R2 binding is absent. Large reports consume D1 capacity. KV is a cache. Keep primary data in database backups.

## Execution and provider costs

The [Worker configuration](../app/wrangler.jsonc) defines four website workflows and points at the [audit Worker](../app/wrangler.audit.jsonc) for site audits. The audit Worker has no public URL. Its Durable Object stores temporary crawl state. Cron ticks every 15 minutes for scheduled work and once daily for cleanup. The [mobile scheduler](../app/src/server/aso/tracking.mjs) claims a limited batch of due keywords. It records a successful observation separately from a failed store request.

Treg is the only gateway for paid keyword, domain and backlink data. Existing report builders retain the upstream request schema. [The transport](../app/src/server/lib/dataforseo/treg.ts) maps versioned operations to Treg and refuses arbitrary destinations. The team token stays on the server. [Billing](https://treg.to/app#orgs/billing) opens on Treg. The connection test reads the available balance. Ordinary store searches are independent of this integration.

A standard public HTML audit needs no SEO token. Live market research, optional AI analysis, map tiles, rendering services and scheduled checks can incur charges. Use small jobs first. Check the [Worker CPU and request limits](https://developers.cloudflare.com/workers/platform/limits/), [Workflow limits](https://developers.cloudflare.com/workflows/reference/limits/) and [D1 allowances](https://developers.cloudflare.com/d1/platform/pricing/). The free account CPU ceiling can affect parsing, scraping or rendering before reaching a daily request quota.

## Dependency and compatibility review

The [manifest](../app/package.json) and [lockfile](../app/pnpm-lock.yaml) record the exact resolved packages. The table covers the direct dependencies by role.

| Responsibility | Dependencies and runtime decision |
| --- | --- |
| Application | React, React DOM, TanStack Start, Router, Query, Query Core, Form and Table, Base UI, Phosphor, Sonner, class-variance-authority, cn, Tailwind, tw-animate-css and country-flag-icons stay in the existing interface. The browser bundle is code-split |
| Tables and reporting | Leaflet and React Leaflet, modern-screenshot, Papa Parse, React Markdown, remark-gfm, YAML and Takumi serve maps, downloads, report documents and images. The image renderer uses WebAssembly |
| Runtime and validation | Zod, remeda, UUID, tldts, fast-xml-parser, htmlparser2, robots-parser, web-bot-auth, http-message-sig and jose validate data, normalize sites, parse documents and support signed requests and OAuth. Node compatibility is enabled on both Workers |
| Identity and database | Better Auth and its API key plugin retain the SEO grant model. Drizzle targets the [D1 adapter](../app/src/db/d1/). The upstream postgres driver remains available to the original SEO modules. The unified installation requires D1-compatible bindings for access and mobile storage |
| AI and tool clients | The MCP client, server, SDK, ext-apps, Agents, AI SDK and OpenRouter provider keep the tool and widget contracts. HTTP transport replaces mobile desktop process I/O. Browser widgets are built separately |
| Hosted-only branches | The Every App SDK, Cloudflare OAuth provider, Autumn, disposable-email-domains-js, PostHog browser and Node SDKs and account-management branches are inherited. Hosted signup, automatic product telemetry and hosted billing are inactive in this deployment. Connecting PostHog as an analytics source is an independent opt-in action |
| Store discovery | Adapted Apple and Play parsers in [vendor](../app/vendor/) use Fetch, URL, htmlparser2 and Ramda with bounded inputs. The original Node scraper HTTP clients and filesystem cache are unnecessary. Apple web results provide a fallback when a public endpoint is limited. Instrument Sans and Geist ship locally with [notices](notices/) |
| Build and checks | Vite, its React, Tailwind, Cloudflare and TanStack development plugins, Router and React devtools, Workers, Node, React, React DOM, Leaflet and Papa Parse types, TypeScript, tsx, Wrangler, Drizzle Kit, chalk, fflate, jsonc-parser, oxc-parser, Oxlint and its type-aware engine, Prettier, Vitest, libSQL, Cheerio and Playwright run in build, test or development contexts. Browser checks target the recorded Worker |

The primary build uses the [bundle checks](../app/vite-plugin-lean-worker-bundle.ts) to keep expensive modules out of startup. Deployment uses project-local Wrangler. The original launcher, port manager, machine credentials and cloud provisioning tools are unnecessary. The optional [standalone build](../app/scripts/celld/) packages the same business logic behind compatible bindings. Its DNS-aware crawler gateway and external storage run outside the Worker. See [hosting limitations](HOSTING.md) before choosing that runtime.
