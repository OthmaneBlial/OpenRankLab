# Changelog

## Unreleased

- Added [ten Computer Use prompts](../COMPUTER_USE.md) for first-time installation, Google ownership, GA4 tracking, Treg and reconnection.
- Added green checks for verified integrations, per-site Google links and a light default theme. The theme can still follow the operating system.
- Documented Google Cloud setup with existing clients and exact callback addresses for the local and hosted dashboards.

### First public preview

- Combined the website dashboard from OpenSEO and the mobile research tools from OpenASO in a single owner-protected installation.
- Added a four-step welcome flow, workspace switching, saved preferences and a central integration screen.
- Added Google Cloud, Search Console and GA4 guides with copyable callbacks, AI setup prompts, read-only OAuth, refresh handling and reminders for expiring grants.
- Consolidated paid SEO research on Treg. The dashboard links to team billing, key management and connection testing. Public store research works without a token.
- Adapted Google Play and Apple listing parsers, store searches, keyword scoring, competitor comparisons, reviews, exports and rank history to Workers. Added a public-page fallback when Apple limits its search service.
- Added Cloudflare provisioning, private sessions, D1 migrations, KV caching, background jobs and isolated audit execution.
- Added deployment checks, a standalone container build, backup guidance and repeatable browser checks against an installed Worker.

### Fixes

- Prevented older Worker runtimes from rejecting Treg balance requests and Google token exchanges. Authenticated requests now stop at redirects.
- Distinguished saved credentials from successful provider checks and added guidance for invalid team tokens.
- Kept the rank history graph and competitor table within narrow screens. Same-day checks show their times.
- Verified both onboarding paths regardless of which workspace was last selected.
- Made paid metric retrieval optional when importing a keyword list.
- Updated agent setup instructions and Google recovery links. The SEO agent can check the Treg team balance in USD with `whoami`.

Read [feature coverage](FEATURE_PARITY.md) for the distinction between source coverage, live checks and services that need operator credentials.
