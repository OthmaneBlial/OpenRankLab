# Security policy

OpenRankLab is a single-owner application. The repository is public. Each working installation and its data belong to the operator. Security fixes target the current `main` branch.

## Report a security problem

Use **Security → Report a vulnerability** on GitHub if available. If private reporting is unavailable, open an issue titled **Request a private security contact** with no technical details. Wait for a private channel before sending a reproduction. Do not include an active exploit, access key, client secret, callback query string, private URL, personal information or database dump.

Provide the affected commit, runtime, impact, neutral reproduction steps and a suggested fix if you have one. Use a disposable installation you control. Do not test another person’s dashboard or third-party services.

## Deployment boundaries

- Use HTTPS. Keep the owner key private. There is no public account bootstrap. The owner session is a Secure, HttpOnly cookie. Session records are stored as digests, expire after 14 days and are removed on sign-out.
- An MCP key authorizes access to data and actions, including paid requests. Only configure trusted clients. Keep the key separate from the owner key.
- The underlying SEO engine uses one internal identity behind the OpenRankLab guard. Never publish an unguarded entrypoint or bypass `ownerAccess`. The audit Worker has no public route.
- Keep secrets out of Git, logs and images. Back up the credential store separately from the database. A database export includes confidential content even when token values are encrypted.
- Keep provider credentials scoped to this installation. The setup prompts use public configuration. Review each prompt before sharing it with an agent. Never give an agent the contents of the credential store.
- Limit network access. The Worker uses a public-network fetch policy and validates crawl destinations. The container uses a private DNS-pinning gateway. Keep its storage, operator and gateway ports off the public Internet.
- Keep public access to reports, crawls and exports behind authentication. Check downloaded files for sensitive information before sharing them.

## If a secret is exposed

1. Restrict access to the affected installation and pause scheduled work where needed.
2. Revoke a leaked provider key at that provider, replace it in **Integrations** and review usage. For Google, review grants for this installation’s dedicated client and reconnect only the affected services.
3. If an owner or MCP key leaks, take the instance offline until you have replaced the affected key and its matching digest. Invalidate sessions. Keep the database encryption key stable during an access-key change.
4. If the encryption key leaks, assume stored credentials may be exposed. Revoke them and plan recovery with a new key and fresh grants. Blindly changing an encryption secret makes existing ciphertext unreadable.
5. Check the [recovery guide](../docs/OPERATIONS.md) before restoring an older database or deployment. Test access from a new browser session.

Consult [Google’s OAuth security guidance](https://developers.google.com/identity/protocols/oauth2/resources/best-practices) and [Workers Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) when changing an installation.
