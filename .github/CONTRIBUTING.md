# Contributing to OpenRankLab

Start with a small problem you can reproduce. The [coverage list](../docs/FEATURE_PARITY.md) links to the original tools and workflows. Please keep a website-only or app-only installation useful even when it has no external credentials.

## Make a change

1. Fork the repository, create a branch and use Node.js 24 with npm.
2. Run `npm ci` at the root. The installer uses a pinned copy of pnpm for `app/`.
3. Change the smallest relevant part of the application. Add a test for a new branch or regression. Use the existing TypeScript schemas and design components. Keep interface copy and primary documentation in English.
4. Run the checks below. The build regenerates the route tree before type checking.

```sh
npm run build
npm run types:check
npm run lint
npm test
```

For the alternative runtime, also run `npm run build:standalone`. The [hosting guide](../docs/HOSTING.md) covers development, Compose and server installations.

## Where to work

| Area | Path |
| --- | --- |
| Routes and dashboard | `app/src/routes` and `app/src/client` |
| First run and provider guides | `app/src/client/lab` and `app/src/shared/setup.ts` |
| SEO operations and MCP | `app/src/server/features`, `app/src/serverFunctions` and `app/src/server/mcp` |
| Store data, UI and tracking | `app/src/server/aso` and `app/src/client/aso` |
| Access control and encrypted settings | `app/src/server/lab` |
| Schema and migrations | `app/src/db` and `app/drizzle/sqlite` |
| Deployment | `app/scripts` and `app/deploy/standalone` |

Append migrations. Preserve old rows, keys and token grants. Include a recovery note for a schema change. Use small synthetic fixtures for provider errors. A live paid request should always be an explicit operator decision.

## Reviewing the result

Run `npm run test:e2e` only from the checkout for your own isolated Cloudflare installation. The command needs Chrome and the installation keys. It tests a real session without asking for paid reports or modifying the project list. CI builds the two targets and runs isolated checks, with no production credentials.

In your pull request, describe the user-visible result, the platforms you checked and any checks still pending. For a UI change include a light or dark screenshot at a useful size with neutral data only. Keep author credits and upstream notices intact.

Read the [security policy](SECURITY.md) before sharing any report. Never post credentials, OAuth callback query strings, browser storage, Worker logs or database exports.
