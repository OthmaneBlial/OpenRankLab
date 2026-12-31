# Hosting OpenRankLab

[Quick start](../README.md#quick-start) · [Integration guides](../README.md#choose-your-integrations) · [Backups and updates](OPERATIONS.md) · [Security](../.github/SECURITY.md)

| Target | Best for | Status |
| --- | --- | --- |
| [Cloudflare Workers](#cloudflare-workers) | A private dashboard with managed jobs and storage | Primary deployment. Browser and API checks run here |
| [Local development](#local-development) | Editing routes and running isolated tests | Development only |
| [Docker Compose](#docker-compose) | A single Linux host with persistent disks | Experimental. CI builds the image and validates Compose |
| [Linux VPS](#linux-vps) or [AWS](#aws) | Running the same Compose stack behind TLS | Operator-managed, runtime unverified |
| [Railway](#railway) | A container and a private S3-compatible bucket | Experimental, runtime unverified |

Use **one installation per checkout**. Install [Git](https://git-scm.com/downloads) and [Node.js 24](https://nodejs.org/en/download) with npm. Start a new checkout with these commands.

```sh
git clone https://github.com/OthmaneBlial/OpenRankLab.git
cd OpenRankLab
npm ci
```

Run all commands from the repository root unless a step says otherwise. The installer uses a pinned copy of pnpm for the application. No global Wrangler or pnpm installation is required.

## Cloudflare Workers

1. Open [Workers & Pages](https://dash.cloudflare.com/). Complete the account setup and reserve a `workers.dev` subdomain if needed. Review the [free limits](https://developers.cloudflare.com/workers/platform/limits/). Select an account where you can create Workers, Workflows, D1 and KV.
2. Run `npm run login`. Approve Wrangler in your browser. If you have several accounts, set `CLOUDFLARE_ACCOUNT_ID` in this shell to the intended account ID. An operator can supply a scoped `CLOUDFLARE_API_TOKEN` from a secret manager instead. Never put it in a frontend variable, a committed file or the dashboard.
3. Run `npm run setup:cloudflare`. The installer checks names, records ownership in `app/.openranklab/installation.json`, creates D1 and KV and generates local deployment configuration. Back up the [installation keys](OPERATIONS.md#what-to-back-up) before continuing. For a conflict, verify the account and restore the original state of your installation. Do not copy IDs from another app.
4. Run `npm run deploy`. The deployment builds and type-checks, applies pending migrations, publishes the internal audit Worker and the dashboard, then checks the public health endpoint, the private API boundary and frontend assets. It prints the HTTPS address.
5. Run `npm run access` and use the owner key on that address. No user registration is necessary. Go to **Integrations** for [Google Cloud](../README.md#google-cloud) or [Treg](../README.md#treg). You can also start with [a public app listing](../README.md#mobile-apps).
6. Run the [deployed smoke test](OPERATIONS.md#verify-the-deployment) from the same checkout.

The default resources are `openranklab`, `openranklab-audit`, `openranklab-db` and `openranklab-cache`. Workflows, a SQLite-backed Durable Object and cron triggers are defined in the [dashboard](../app/wrangler.jsonc) and [audit](../app/wrangler.audit.jsonc) configurations. No DNS changes or R2 bucket are needed. Large crawls, scheduled rank checks and high traffic can reach usage limits. Check provider pricing separately.

## Local development

Use a fresh development checkout with independent keys and data.

```sh
npm run setup:local
npm run db:local
npm run dev
```

Open `http://localhost:3001`. Use the `OWNER_KEY` from `app/.local/local-access.env`. The application reads bindings from `app/.dev.vars`. Keep both files private. Use the exact localhost origin for the login cookie. Leave the development server on loopback. Never use a public tunnel or real production credentials for this workflow.

The development stack uses Vite and local Workers bindings. Test production scheduling, provider callbacks and real store traffic on a dedicated HTTPS deployment. See [Contributing](../.github/CONTRIBUTING.md) for build, lint and unit checks.

## Docker Compose

This uses the same Worker bundle with a [celld](https://github.com/denoland/celld) runtime adapter for D1, KV, workflows and scheduling. A private RustFS service provides object storage. The image pins celld 0.5.1. Its upstream project has announced the transition to workerd. Review the runtime's maintenance status before using this path for sensitive or long-lived installations.

Use Docker Engine with Compose v2 on Linux amd64 or arm64, a **4 KiB** host kernel page size (`getconf PAGESIZE` should print `4096`) and persistent storage. The application image is built from source.

```sh
npm run setup:docker
docker compose --env-file .env -f app/deploy/standalone/compose.yaml config --quiet
docker compose --env-file .env -f app/deploy/standalone/compose.yaml up -d --build
docker compose --env-file .env -f app/deploy/standalone/compose.yaml ps
```

- **Keys** — The setup command creates `.env` and `app/.local/docker-access.env` with private permissions. It refuses to overwrite an existing pair. Read `OWNER_KEY` in the access file and store both files in an encrypted backup. [The example](../.env.example) contains no credentials.
- **Startup** — Wait for the services to become healthy. The entrypoint initializes the private bucket, deploys the bundle and applies pending migrations. View bounded logs with `docker compose --env-file .env -f app/deploy/standalone/compose.yaml logs --tail=50 dashboard`. Keep logs private.
- **Address** — The default listener is `127.0.0.1:3001`. Visit `http://localhost:3001` on that machine. For another loopback port set both `OPENRANKLAB_PORT` and the port in `BETTER_AUTH_URL` in `.env` before starting.
- **Storage** — Keep the `runtime` and `storage` volumes together. Never run `down -v` on an installation you want to keep. See [container recovery](OPERATIONS.md#container-backups).
- **Updates** — Back up, pull the intended commit and re-run `up -d --build` with the same files, volumes and Compose project. Check sign-in and an existing project. Do not re-run the key generator.

## Linux VPS

1. Install [Docker Engine and Compose](https://docs.docker.com/engine/install/ubuntu/) on a supported host. Allow only restricted administrative access and the ports required by the TLS proxy. Choose a stable HTTPS address you control.
2. Follow the [Compose steps](#docker-compose). Before the first start set `BETTER_AUTH_URL` to your HTTPS origin, for example `https://example.com`. Use your actual dashboard host, without a path. Keep the port mapping on loopback.
3. Put your existing TLS proxy in front of `127.0.0.1:3001`. Preserve the request host, scheme, query string and cookies. Disable caching for private pages and APIs. Do not publish the runtime control port `8081`, crawler gateway `8090` or storage port `9000`.
4. Check `/api/health` and verify that an unauthenticated `/api/lab` returns 401. Sign in, copy the callback URLs from **Integrations → Google Cloud** and update only the OAuth client for this instance. Set up encrypted, off-host backups.

## AWS

Use a single Linux EC2 instance and the same [VPS setup](#linux-vps). Choose persistent, encrypted EBS storage for both Docker volumes and the private configuration. Restrict security-group ingress to the TLS endpoint and your administration path. Keep the dashboard behind the proxy. Use a single replica. Take consistent volume snapshots while the stack is stopped and back up the matching keys separately. Read [EC2 pricing](https://aws.amazon.com/ec2/pricing/) and [EBS snapshot guidance](https://docs.aws.amazon.com/ebs/latest/userguide/ebs-creating-snapshot.html) before provisioning.

## Railway

Railway, a volume, a bucket and outbound traffic can incur charges. Check your plan before creating any resources.

1. Generate a private key pair with `npm run setup:docker` on a trusted machine. Keep the access file there. Use [a Dockerfile service](https://docs.railway.com/builds/dockerfiles) from this repository, with the **root directory** set to `/app` and `RAILWAY_DOCKERFILE_PATH=deploy/standalone/Dockerfile` relative to that build context.
2. Create a dedicated [private bucket](https://docs.railway.com/storage-buckets) or compatible S3 store. The external bucket must already exist. Supply `CELLD_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `S3_ENDPOINT` from the bucket service. Use HTTPS for the endpoint and credentials scoped to this bucket. The generated Compose storage keys only apply to the bundled RustFS service.
3. Attach a [writable volume](https://docs.railway.com/volumes/reference) at `/data`. The container runs as the Node user (UID 1000). Confirm that user can write the mount. Use one replica and avoid overlapping writers.
4. In private variables, copy `OWNER_DIGEST`, `MCP_DIGEST`, `BETTER_AUTH_SECRET`, `CRAWLER_ACCESS_SECRET`, `CRAWL_GATEWAY_SECRET` and `OPENSEO_OPERATOR_SECRET` from the generated `.env`. Do not upload the raw owner or MCP key.
5. Use [public networking](https://docs.railway.com/networking/public-networking) with target port `8080`. Set `BETTER_AUTH_URL` to that exact HTTPS origin. Set the health path to `/api/health` and allow time for initial migrations. Keep the two internal ports private.
6. Deploy, verify the 401 boundary and sign in. Confirm data survives a restart. Back up the volume, bucket and private settings before updates. Google redirects must match the final origin exactly.
