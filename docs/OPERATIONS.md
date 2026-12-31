# Operating OpenRankLab

[Installation](HOSTING.md) · [Google recovery](../README.md#what-if-google-disconnects-after-a-week) · [Treg](../README.md#treg) · [Security](../.github/SECURITY.md)

These instructions assume the original checkout and installation. Run npm commands from the repository root. The helper uses the selected Cloudflare account and refuses to adopt a different Worker, D1 database or KV namespace.

## What to back up

| Item | Location | Why you need it |
| --- | --- | --- |
| Installation record | `app/.openranklab/installation.json` | Account, resource IDs, public origin, installation marker and expected key fingerprint |
| Owner and MCP keys | `openranklab-owner` and `openranklab-mcp` | Sign in and authorize agent clients. Workers store their digests |
| Encryption key | `openranklab-encryption` | Supplies `BETTER_AUTH_SECRET` for stored credentials and Google grants |
| Crawler key | `openranklab-crawler` | Supplies `CRAWLER_ACCESS_SECRET` to both Workers |
| D1 export | `app/.openranklab/backup-*.sql` | Project data, settings, encrypted provider credentials, report objects and history |
| Source revision | `git rev-parse HEAD` and the two deployed version IDs | Match the application to its database schema |

On macOS, the four key names are **Keychain** services under the account `openranklab`. Use Keychain Access and a trusted password manager to preserve the original values. On other platforms they are private files with those names under `app/.openranklab/`. Move copies into encrypted storage, separate from database exports. Preserve their file permissions. Never add any of these files to Git. Store backups outside the checkout.

`npm run access` retrieves the owner key. `npm run access -- mcp` retrieves the separate agent key. macOS uses the clipboard. Clear it immediately after pasting. On other systems open the indicated private file securely. A new clone cannot retrieve the original secrets from Cloudflare.

## Update a Cloudflare installation

1. Confirm which installation you are updating. Check the [changelog](CHANGELOG.md). Pause scheduled paid lookups during maintenance if necessary.
2. Run the following in a clean checkout. Confirm that the backup succeeds before updating.

```sh
npm run backup
git pull --ff-only
npm ci
npm run deploy
npm run test:e2e
```

`npm run deploy` compiles the assets, checks the types, applies pending [D1 migrations](../app/drizzle/sqlite/) and deploys the two Workers. Applied migrations are skipped. `npm run db:migrate` applies pending remote migrations separately for operators who need that step. Check migration compatibility with the previous version before using it. Never edit a migration that has already shipped.

Ordinary updates preserve the Worker secrets. If a key or marker is missing, restore the original installation from your backup. Stop if the configured account or origin changed unexpectedly. A new encryption key cannot read old credentials.

## Verify the deployment

Run `npm run test:e2e` with Google Chrome installed. The [Playwright check](../app/scripts/verify-cloudflare.mjs) accepts only the recorded HTTPS Worker address and a matching key fingerprint. It checks access control, owner authentication and logout, OAuth rejection, both MCP endpoints and the integration guides at desktop and mobile widths. Browser debugging must be disabled to keep credentials private. No paid research is required.

For a deeper check, use a test installation. Create `https://example.com`, run a small HTML audit and export the issues. Add the public Facebook listing for each store. Check a keyword and record the selected workspace. Deploy again, then sign in from a new browser and check projects, saved settings and history. For each authorized Google connection check the selected property and reload the same date range. In Treg use **Test connection** to read the USD balance. Stop before any paid request unless approved.

If a newly published asset is briefly missing, wait for the deployment command to finish, then refresh once. If the problem persists, compare the health response's `X-OpenRankLab-Build` header, the deployment status and the affected browser request. Share only redacted details.

## Restore a checkout

1. Recover the matching source revision and run `npm ci`.
2. Restore `app/.openranklab/installation.json` and the original four keys. Restore the directory with private permissions (`0700`) and files with `0600`. On macOS restore the matching Keychain entries.
3. Authenticate to the original account with `npm run login`. From `app/` run `node scripts/cloudflare.mjs check` to verify the resource and key fingerprints and regenerate the private binding files. This command checks local keys against the installation record. It cannot read back Cloudflare's secret values.
4. If the deployment and database are healthy, return to the root and run `npm run test:e2e`. Only deploy if the code needs an update.

## Roll back application code

From `app/` inspect both deployment histories. Use the same Cloudflare account as the original installation.

```sh
./node_modules/.bin/wrangler deployments list --config wrangler.instance.json
./node_modules/.bin/wrangler deployments list --config wrangler.instance-audit.json
```

Identify the last known good version of each changed Worker. Confirm it supports the current migrations, Workflow classes, Durable Object bindings and secrets. Set `AUDIT_VERSION_ID` and `DASHBOARD_VERSION_ID` to the corresponding **version IDs**. Roll back only the affected Workers. Review Wrangler’s confirmation before changing live traffic.

```sh
./node_modules/.bin/wrangler rollback "${AUDIT_VERSION_ID:?Choose an audit version}" --config wrangler.instance-audit.json
./node_modules/.bin/wrangler rollback "${DASHBOARD_VERSION_ID:?Choose a dashboard version}" --config wrangler.instance.json
```

A [Worker rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) leaves D1 data in place. If a schema change prevents safe rollback, prefer a forward-compatible fix. Return to the root and verify the deployment again.

## Restore D1

**Protect the current state first.** Export it with `npm run backup`, stop writes and scheduled work, and record the current bookmark before a recovery. Restoring to an earlier point loses later writes and can bring back old sessions and revoked connection records. Keep the installation private until you have invalidated old sessions and checked provider access.

From `app/`, obtain a bookmark and a candidate recovery point with the [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) commands. Use an RFC 3339 timestamp within the retention window. Cloudflare currently documents seven days on Workers Free and thirty days on Workers Paid.

```sh
./node_modules/.bin/wrangler d1 time-travel info DB --config wrangler.instance.json
./node_modules/.bin/wrangler d1 time-travel info DB --timestamp "$RECOVERY_TIME" --config wrangler.instance.json
```

After confirming the target database, the time and the rollback consequences, set `RECOVERY_BOOKMARK` to the selected bookmark and run the restore command once.

```sh
./node_modules/.bin/wrangler d1 time-travel restore DB --bookmark "$RECOVERY_BOOKMARK" --config wrangler.instance.json
```

Preserve the recovery receipt and previous bookmark. Check `PRAGMA integrity_check`, `PRAGMA foreign_key_check`, migration history and known records. Invalidate restored owner sessions with `DELETE FROM lab_sessions` **only on the recovered installation**, then sign in again. Google may have rotated or revoked tokens since the snapshot. Reconnect any affected account. Confirm that all restored schedules and paid providers are still wanted before resuming work.

### Check an SQL backup without touching production

Use a fresh in-memory SQLite database. Set `BACKUP_FILE` to the private export path. The expected output is `ok`, no foreign-key error rows, then the migration count.

```sh
sqlite3 -bail :memory: <<SQL
.read "$BACKUP_FILE"
PRAGMA integrity_check;
PRAGMA foreign_key_check;
SELECT count(*) FROM d1_migrations;
SQL
```

For larger exports use [Cloudflare’s import guidance](https://developers.cloudflare.com/d1/best-practices/import-export-data/) and a **new, empty, dedicated recovery database**. From `app/` run `./node_modules/.bin/wrangler d1 execute "$EMPTY_RECOVERY_DB" --remote --file "$BACKUP_FILE" --config wrangler.instance.json`. Confirm the destination before executing. A recovery database can be used to inspect and recover data. The installer will not silently rebind the live Worker to its ID. Never import an export over existing project data.

## Container backups

For [Docker Compose](HOSTING.md#docker-compose), stop the dashboard first, then storage. Snapshot both persistent volumes and preserve the matching `.env` and `app/.local/docker-access.env` in separate secure storage. For an external object store, preserve its objects and version history alongside the stopped runtime volume. Record the deployed image and source revision.

Recover into an isolated environment with the same keys, buckets, volume contents and single-writer configuration. Keep schedules and outgoing integrations isolated during a recovery drill. Check startup, sign-in, project counts and history before switching traffic. Keep the last working snapshot until the replacement passes those checks. Cloudflare Time Travel and `npm run backup` apply only to the Cloudflare deployment.
