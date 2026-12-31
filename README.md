# OpenRankLab

**One dashboard. SEO & ASO. Fully self-hosted.**

> **Development preview.** The first protected Cloudflare build is running. Unified onboarding, live store checks, dependency updates and Google authorization checks are in progress. Wait for the release checklist before connecting production accounts.

OpenRankLab is based on [OpenSEO](https://github.com/every-app/open-seo) by Ben Senescu and OpenASO. It brings the original website dashboard, reports and analysis tools together with mobile store research and rank history in a single private workspace.

| Source | What comes from it | License |
| --- | --- | --- |
| [OpenSEO](https://github.com/every-app/open-seo), version 0.1.36 | Website UI, charts, Drizzle schemas, audit engine, search and analytics integrations, workflows, reporting and MCP tools | [MIT](licenses/OpenSEO.txt) |
| OpenASO, version 1.0.0 | Store research and monitoring UI, Google Play and Apple App Store data processing, scoring, listing suggestions, review summaries, tracking and MCP tools | [ISC](LICENSE) |

The ASO module uses public store listings and the parsers in [google-play-scraper](https://github.com/facundoolano/google-play-scraper) and [app-store-scraper](https://github.com/facundoolano/app-store-scraper). Keyword scores are estimates. See [feature coverage](FEATURE_PARITY.md) for scope and verification.

## Try the source

Use Node.js 24 or later and pnpm 10.30.1. Run these commands in a new directory.

```sh
git clone https://github.com/OthmaneBlial/OpenRankLab.git
cd OpenRankLab
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

OpenRankLab runs in your own account. Create separate credentials for each installation. Keep your secrets, local configuration, database backups and browser state out of version control. The project includes no shared account, demo login or provider keys.
