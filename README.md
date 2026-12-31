<p align="center">
  <img src="docs/openranklab.svg" alt="OpenRankLab — One dashboard. SEO &amp; ASO. Fully self-hosted." width="100%">
</p>

<p align="center">
  <a href="https://github.com/OthmaneBlial/OpenRankLab/actions/workflows/ci.yml"><img alt="Build and test status" src="https://github.com/OthmaneBlial/OpenRankLab/actions/workflows/ci.yml/badge.svg?branch=main"></a>
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick&nbsp;start</strong></a> &nbsp;·&nbsp;
  <a href="#treg"><strong>Treg</strong></a> &nbsp;·&nbsp;
  <a href="#google-cloud">Google&nbsp;Cloud</a> &nbsp;·&nbsp;
  <a href="#google-search-console">Search&nbsp;Console</a> &nbsp;·&nbsp;
  <a href="#google-analytics-4">GA4</a> &nbsp;·&nbsp;
  <a href="#mobile-apps">App&nbsp;stores</a> &nbsp;·&nbsp;
  <a href="docs/HOSTING.md">Hosting</a> &nbsp;·&nbsp;
  <a href="#troubleshooting">Help</a>
</p>

**OpenRankLab** is a private dashboard for the websites and mobile apps you manage. Find which searches bring people to a site, inspect the pages they land on, and see how a mobile listing ranks in each market. Run it in your own account and connect only the services you use.

**OpenRankLab is based on [OpenSEO](https://github.com/every-app/open-seo) by Ben Senescu.** OpenASO was created by the maintainer of OpenRankLab, inspired by OpenSEO, to bring a similar workflow to mobile apps. See [credits and licenses](#credits-and-licenses) and the [feature inventory](docs/FEATURE_PARITY.md).

> [!NOTE]
> **Try it without a provider account.** Start with a public [app listing](#mobile-apps) or an [HTML audit](#add-a-website). Add [Treg](#treg) for paid SEO research. Connect Google only when you want private site reports. [See which workflows have been verified](docs/FEATURE_PARITY.md#verification).

| Website SEO | Mobile App ASO |
| --- | --- |
| Compare clicks, impressions, CTR and position | Track Google Play and Apple App Store listings |
| Explore organic traffic, engagement and key events | Follow keyword ranks, history and weekly changes |
| Crawl pages and investigate technical issues | Compare competitors and find missing terms |
| Research keywords, domains and backlinks | Discover keywords through store autocomplete |
| Track rankings, local results and AI visibility | Review metadata, ratings and recurring complaints |
| Export tables and create reports | Draft listing changes and export keyword data |

## Quick start

**Want an agent to walk you through it?** [Copy the Computer Use prompts for ChatGPT or Claude](COMPUTER_USE.md). Start with an empty computer or jump straight to connecting an existing Google property.

Install [Git](https://git-scm.com/downloads) and [Node.js 24 LTS](https://nodejs.org/en/download) with npm. Use a fresh checkout for each installation.

```sh
git clone https://github.com/OthmaneBlial/OpenRankLab.git
cd OpenRankLab
npm install
```

### Run on your computer first

No hosting account is needed. From the repository root, run these commands once for a fresh local setup.

```sh
npm run setup:local
npm run db:local
npm run dev
```

Wait for the first compilation to finish, then open `http://localhost:3001`. Enter `OWNER_KEY` from `app/.local/local-access.env` privately. Choose **Website SEO** or **Mobile App ASO**. Start in light mode, then use the theme button for system or dark mode. Try the [Google](#google-cloud) and [Treg](#treg) guides on this computer. The development server is for a trusted local machine. Keep it on loopback. Use **Ctrl+C** to stop and `npm run dev` to reopen it. Keep your [local keys and database](docs/HOSTING.md#local-development).

### Deploy to Cloudflare Workers

Use a [Cloudflare account](https://dash.cloudflare.com/sign-up) and a fresh checkout with the dependencies installed. If you tested locally, keep that checkout and make a second copy from GitHub in a separate directory. Your local database, sessions and keys stay on your machine. Add the website in the hosted dashboard, add its two callback URLs in Google Cloud, and reconnect the services there. [Follow the handover prompts](COMPUTER_USE.md#4-put-openranklab-on-cloudflare).

```sh
npm run login
npm run setup:cloudflare
npm run deploy
npm run access
```

1. **Sign in to Cloudflare.** `npm run login` opens the official Wrangler authorization page. Select your account and return to the terminal. Skip this command if Wrangler is already authenticated. If your login has several accounts, set `CLOUDFLARE_ACCOUNT_ID` in your shell.
2. **Provision the installation.** Setup checks resource ownership, creates the database and cache, and generates independent owner, MCP, encryption and crawler keys. If a name is taken, stop and check the account and your installation backup. Never paste someone else's binding IDs.
3. **Open the printed HTTPS address.** The deployment command applies D1 migrations and publishes the application. The address looks like `https://openranklab.<your-subdomain>.workers.dev`. Use the actual address from your terminal for all Google callbacks.
4. **Sign in with the owner key.** On macOS, `npm run access` copies it from Keychain. Paste it into the sign-in form and clear your clipboard. On other systems, the command tells you which local private file to open. There is no public registration.
5. **Choose a workspace.** Enter your site or store URL. You can skip every optional integration and return to **Integrations** later.

> [!IMPORTANT]
> Keep an encrypted backup of `app/.openranklab/` **and** the four keys. On macOS the keys live in Keychain under `openranklab-owner`, `openranklab-mcp`, `openranklab-encryption` and `openranklab-crawler`. A database backup alone cannot decrypt Google grants. Ordinary deployments reuse the same keys.

<details>
<summary><strong>See the first-run wizard</strong></summary>

![Choose Website SEO or Mobile App ASO during setup](docs/screenshots/welcome.png)

</details>

### Other ways to run OpenRankLab

Follow the [hosting guide](docs/HOSTING.md) for [local development](docs/HOSTING.md#local-development), [Docker Compose](docs/HOSTING.md#docker-compose), [Railway](docs/HOSTING.md#railway), [AWS](docs/HOSTING.md#aws) or a [Linux VPS](docs/HOSTING.md#linux-vps). Cloudflare is the deployed and browser-tested target. CI builds the standalone image. Its other hosting paths are experimental.

## Choose your integrations

Start with the row for the question you want answered. All accounts and credentials belong to your installation.

| I want to… | Connect | Cost or prerequisite |
| --- | --- | --- |
| Audit a public website | [Website SEO](#add-a-website) | Standard HTML crawling requires no provider key |
| See Google searches and page positions | [Google Cloud](#google-cloud) + [Search Console](#google-search-console) | Access to a verified site |
| Understand visits after a click | [Google Cloud](#google-cloud) + [GA4](#google-analytics-4) | A GA4 property collecting events |
| Research apps and competitors | [Google Play or App Store](#mobile-apps) | Public data, no store credentials |
| Research keywords, domains and backlinks | [Treg](#treg) · [Check your balance](https://treg.to/app#orgs/billing) | Prepaid team credit |
| Use an alternate SERP source | [Cloro](#other-providers) | Provider credits |
| Run AI analysis or render JavaScript | [OpenRouter or Context.dev](#other-providers) | Depends on model or plan |
| Add map tiles to local reports | [Google Maps](#other-providers) | Billing-enabled Google project |
| Use an alternative analytics source | [Plausible, PostHog or Umami](#alternative-analytics) | Read access and API-enabled plan or compatible server |

### Add a website

Choose **Website SEO** and enter `https://example.com`. The dashboard belongs to that project. Use the project selector to add another site, and check the country and language under **Project settings** before starting keyword research.

**Bring your own keywords for free.** Open **Saved Keywords → Import keywords**. Paste one phrase per line or a CSV with the phrase in the first column. Add an optional tag. Leave **Fetch volume, difficulty and CPC now** off to save the list without a paid request. Open the export menu to download your list.

In this guide, **example.com is a placeholder**. You can explore a public page, but you cannot verify ownership of the example domain. Use a domain you control for Google. Never install tags or change DNS on someone else's website.

<details>
<summary><strong>See an example audit in dark mode</strong></summary>

![An HTML audit of example.com with four warnings and a suggested fix](docs/screenshots/audit.png)

Open **Site Audit**, select a completed run and choose an issue to see the affected pages. Use **Copy prompt** for help with a fix or **Export** for a CSV. Review changes before applying them to a live website.

</details>

### Treg

**[Open Treg billing ↗](https://treg.to/app#orgs/billing)** &nbsp;·&nbsp; [API keys ↗](https://treg.to/app#orgs/keys) &nbsp;·&nbsp; [Docs ↗](https://treg.to/docs)

Use **one Treg team token** for keyword volumes, search results, backlinks, domain reports and supported rank checks. Skip this step if you only need Google reports, public app listings or standard HTML audits.

1. **Choose a team.** [Sign in to Treg](https://treg.to/app). Select the team you want to use, or create one.
2. **Check the balance.** Open [Billing](https://treg.to/app#orgs/billing). Check the team name, available USD credit and usage history. You can test a token with an empty balance. Add funds only if you intend to run paid searches.
3. **Create a token.** In [API Keys](https://treg.to/app#orgs/keys), create a dedicated key named `OpenRankLab`. Save it in your password manager. If the controls are unavailable, ask the team administrator.
4. **Connect.** In **OpenRankLab → Integrations → Treg**, paste the key into **Team token**, click **Save credentials**, then **Test connection**. **Saved** confirms storage. The test only reads `GET /billing`. Look for **Connected** and confirm that the displayed USD balance matches your team.
5. **Run a report when ready.** Open **Keyword Research** for a website project. Start with one keyword, choose a market and review the estimate before approving. **Top up** opens [Treg billing](https://treg.to/app#orgs/billing).

![Treg integration with links to team billing and API keys](docs/screenshots/treg.png)

**Prefer a guided setup?** Choose **Set up with AI** on the Treg screen. The generated prompt points your agent to the correct team pages and leaves key entry and spending under your control.

<details>
<summary><strong>Copy a Treg setup prompt</strong></summary>

```text
Help me connect Treg to my own OpenRankLab installation for example.com.
Open https://treg.to/app#orgs/billing in the browser. Pause for me to sign in
and select the team. Show me where to check the USD balance and recent usage.
Open https://treg.to/app#orgs/keys for the same team. Let me create a dedicated
token named OpenRankLab, store it privately and enter it myself in Integrations
→ Treg → Team token. Do not view, copy, print or store the token. After I save
it, use Test connection and compare the balance. Stop there. Do not purchase
credit, enable auto top-up, schedule checks or run a paid query. Explain how
to replace a revoked token and how to check billing if the balance is empty.
```

</details>

> [!TIP]
> **Keep spending predictable.** Browser prompts show estimates. Treg bills eligible requests against the selected team. If that team has its own connected provider key, the provider’s terms apply. Review [Treg’s pricing rules](https://treg.to/docs). Live research, agent calls and scheduled checks can consume prepaid credits. Start with one keyword. Keep automatic top-ups off unless you explicitly want them. Review your usage before retrying a request that timed out.

<details>
<summary><strong>Fix a Treg connection or replace a token</strong></summary>

- **Check failed, 401 or 403** — Check the selected team and key permissions. In **Integrations → Treg → Edit**, paste a valid team token without a `Bearer` prefix. Test again.
- **402** — Check [the balance](https://treg.to/app#orgs/billing) for the team that issued the token. Pause scheduled checks if you do not want further spend.
- **429 or temporary outage** — Wait a few minutes, then use **Test connection** again. Your saved token stays in place. If a paid request timed out, check usage in [Billing](https://treg.to/app#orgs/billing) before retrying it.
- **Unavailable report** — Check the [Treg catalog](https://treg.to/catalog) for available operations. An unsupported operation cannot be run with this token. Other reports and workspaces stay available.
- **Rotate a key** — Create the replacement, update OpenRankLab, test the balance, then revoke only the old OpenRankLab key. Never send a token in a support request or AI prompt.

The server supplies `X-Treg-Token` to [Treg REST](https://treg.to/docs). The browser receives connection status and the balance. Existing saved tokens are never returned by the settings API.

</details>

### Google Cloud

Google Cloud is where you register the dashboard that will read your reports. Search Console and Analytics are where your website data lives. **One dedicated Web application client** can read both. Everyone who installs OpenRankLab supplies their own credentials.

#### 1. Choose a project

| Starting point | In [Google Cloud Console](https://console.cloud.google.com/) |
| --- | --- |
| I already use Google Cloud | Click the project selector in the top bar. Open the project you control and check its name. Reuse its enabled APIs and consent settings. Leave all existing clients and redirect URLs intact. |
| This is my first time | Select [New project](https://console.cloud.google.com/projectcreate), name it `OpenRankLab`, choose the appropriate organization or **No organization** for a personal setup, then **Create**. Select the new project when it is ready. |

Projects share branding, audience and publishing status across their clients. Use a separate project if changing those settings would affect another application. You can use an existing verified website and GA4 property in either case.

#### 2. Enable the APIs and check consent

1. Confirm the selected Cloud project and the Google account in the top bar.
2. In **APIs & Services → Library**, enable the APIs for the services you want. Use [Google Search Console API](https://console.cloud.google.com/apis/library/searchconsole.googleapis.com) for Search Console. GA4 needs both [Google Analytics Admin API](https://console.cloud.google.com/apis/library/analyticsadmin.googleapis.com) for property discovery and [Google Analytics Data API](https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com) for reports.
3. Go to [Google Auth Platform](https://console.cloud.google.com/auth/overview). If it shows **Get started**, enter the app name, your support address and developer contact under **Branding**. If it is already configured, review it.
4. Open [Audience](https://console.cloud.google.com/auth/audience). Personal Google accounts use **External**. Internal access is limited to eligible members of a Workspace organization. If the project is in **Testing**, add the Google account that can read the website under **Test users**. Record the publishing status for OpenRankLab.
5. Under **Data Access**, use only the scopes required by the services you want.

| Purpose | Requested scope |
| --- | --- |
| Identify the Google account | `openid` and `email` |
| Read Search Console | `https://www.googleapis.com/auth/webmasters.readonly` |
| Read Analytics | `https://www.googleapis.com/auth/analytics.readonly` |

#### 3. Add a client without disturbing an existing app

1. Open **OpenRankLab → Integrations → Google Cloud** in a second tab. Scroll to **Authorized redirect URIs**. Each address has a **Copy** button. Keep this tab open.
2. In Google Cloud, go to [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients). Choose **Create client** even if other Web clients already exist. Set **Application type → Web application** and **Name → OpenRankLab**.
3. Scroll past **Authorized JavaScript origins**. Leave it empty for this server-side flow. Under **Authorized redirect URIs**, click **Add URI** for each callback and paste one address per row.

   | Destination | Search Console | Google Analytics 4 |
   | --- | --- | --- |
   | On your computer | `http://localhost:3001/api/gsc/oauth/callback` | `http://localhost:3001/api/ga4/oauth/callback` |
   | Cloudflare example | `https://openranklab.<your-subdomain>.workers.dev/api/gsc/oauth/callback` | `https://openranklab.<your-subdomain>.workers.dev/api/ga4/oauth/callback` |
   | Your own HTTPS host | `https://<your-dashboard-host>/api/gsc/oauth/callback` | `https://<your-dashboard-host>/api/ga4/oauth/callback` |

   **Copy the actual addresses from the dashboard.** The domain belongs to the dashboard, even if your monitored website is `https://example.com`. The protocol, host, port, path and trailing slash must match exactly. Google treats `localhost` and `127.0.0.1` as different hosts. Use HTTP only on your own loopback address.

4. For local testing, add the two local rows first. When moving the same installation online, edit **only the new OpenRankLab client** and add the two HTTPS rows. You can keep all four during the transition. Remove any callbacks you no longer control.
5. Click **Create**. In the **OAuth client created** dialog, save the **Client ID** and **Client secret** in a password manager before closing it. Google may only display the secret once. Keep it out of Git, AI chats, issue reports and screenshots.

#### 4. Save, authorize and verify

1. In OpenRankLab, enter the ID and secret, choose the actual **Publishing status**, then **Save credentials → Test connection**. **Format checked** verifies input and encrypted storage. The next step checks the credentials with Google.
2. Select your site in **Website project** and open [Search Console](#google-search-console) or [Google Analytics 4](#google-analytics-4). Use the same Google account that can read the property. Complete consent separately for each service. Only approve the expected read permissions.
3. Google can flag a personal client as unverified. Check the developer, selected account, destination and requested permissions. Stop if anything is unfamiliar. For a test-user restriction, fix the [audience](https://console.cloud.google.com/auth/audience) before retrying. Review [Google’s verification guidance](https://support.google.com/cloud/answer/7454865?hl=en) before wider distribution.
4. Choose the correct property and **Save property**. Select **Open dashboard** or finish **Continue setup → Continue → Start analyzing**. The report may take a moment to load. [Compare the dates and filters](#compare-the-dashboard-with-google) before investigating differences.

A **green check** in Integrations marks a confirmed setup. Google Cloud reflects a usable Google grant. Search Console and Analytics each require a linked property on the selected site. For Treg and other stored keys, a green check records the last successful connection test. A key icon means credentials are saved and still need verification. Editing a key clears the previous result. Run **Test connection** again after replacing credentials.

<details>
<summary><strong>Configure Google Cloud with AI</strong> · Prompt for Codex or Claude Code with browser control</summary>

```text
Configure a dedicated Google Cloud OAuth Web application for my self-hosted
OpenRankLab. Ask me to sign in and choose the intended Cloud project. If I have
none, propose a new project called OpenRankLab. Never modify another client.
Open Integrations → Google Cloud in my installation and copy both exact redirect
URIs. Enable the Search Console API, Analytics Admin API and Analytics Data API
for the services I choose. Walk me through Branding, Audience, test users and
Data Access. Request only openid, email, webmasters.readonly and analytics.readonly
as needed. Ask before changes to the project, billing, audience or publication.
Let me paste the client secret directly into the form. Never read or repeat
secrets, passwords, tokens or private keys. Pause for consent. Verify the callback
and property list for each service, and explain how to reconnect after Testing.
```
</details>

Read Google's [OAuth web-server guide](https://developers.google.com/identity/protocols/oauth2/web-server) and [consent screen instructions](https://developers.google.com/workspace/guides/configure-oauth-consent).

### Google Search Console

**Already verified your site?**

1. Select the website in the top-right menu. Open **Integrations → Search Console → Connect Google Search Console**.
2. Choose the Google account that can read the site, review the read-only request and return to OpenRankLab.
3. If prompted, select `sc-domain:example.com` for a Domain property or `https://example.com/` for a URL-prefix property. Click **Save property**. If a matching property was selected automatically, check the exact address and connected account.
4. Look for **Connected** and open the dashboard. Use **Refresh properties** after a permission change or **Change property or account** to switch. **Disconnect project** removes the link for this website.

**Starting from scratch?**

1. Open [Search Console](https://search.google.com/search-console) and choose **Add property**. Pick one of the following options.

   | Property | Enter | What it covers | How to verify |
   | --- | --- | --- | --- |
   | Domain | `example.com` | All protocols and subdomains | DNS |
   | URL prefix | `https://example.com/` | Only URLs under this exact prefix | HTML file, meta tag or another offered method |

2. **DNS method.** Copy Google's TXT value into a *new* TXT record at your DNS provider. Use the root name that your provider expects, often `@`. Leave existing records intact. Wait for propagation, click **Verify** and keep the record.
3. **HTML method.** For a URL prefix, upload the unchanged HTML file Google provides to the exact public URL it specifies, or add its verification meta tag inside the homepage `<head>`. Deploy, open the public URL and click **Verify**. Keep the verification proof in place.
4. Open `https://example.com/sitemap.xml` using your own domain. Confirm it returns the sitemap. In **Indexing → Sitemaps**, submit its actual location once. Check the status later. Submission alone does not guarantee indexing.
5. Return to OpenRankLab and connect the property. If the property list is empty, check the Google account and verify access in Search Console. A new property may need time to accumulate performance data.

<details>
<summary><strong>Set up Search Console with AI</strong> · Copy and replace example.com</summary>

```text
Guide me through Search Console for https://example.com using browser control.
First check whether I already have access to a matching property. Ask before
creating anything. Compare the Domain property example.com with the URL prefix
https://example.com/. Pause for login, verification and explicit approval before
any DNS change, file upload or deployment. Preserve all existing records and
verification tags. Check the real sitemap URL and avoid duplicate submissions.
Open my website project in OpenRankLab, connect Search Console with read-only
access, pause for consent, choose the correct property and verify a dated report.
Never ask for secrets or expose tokens. If data is pending, tell me where to
check its status and what to do next.
```
</details>

Google guides for [adding a property](https://support.google.com/webmasters/answer/34592?hl=en), [ownership verification](https://support.google.com/webmasters/answer/9008080?hl=en) and [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

### Google Analytics 4

**Already collecting events?**

1. Select the same website under **Website project** and choose **Integrations → Google Analytics 4 → Connect Google Analytics**.
2. Sign in with an account that can read the GA4 property. Review the Analytics read permission and choose **Continue**.
3. Under **Choose property**, search by property name. If names are similar, compare the numeric **Property ID** in Analytics under **Admin → Property details**. The `G-…` measurement ID identifies a data stream and cannot replace the property ID here.
4. Select the property and choose **Save property**. Confirm **Connected**, the account and property ID. Open the dashboard and check **Organic traffic**. If the list is empty, check both Analytics APIs and account access, then **Refresh properties**.

**Starting from scratch?**

1. In [Google Analytics](https://analytics.google.com/), open **Admin → Create**. Reuse an existing account or create one. Add a GA4 property for `example.com`. Choose the time zone and currency you want in reports.
2. Under **Data collection and modification → Data streams**, add a **Web** stream using `https://example.com`. Open the stream and copy its `G-…` measurement ID. The numeric **property ID** identifies the reporting property. The **measurement ID** identifies the stream for your website tag.
3. Before installing anything, use [Tag Assistant](https://tagassistant.google.com/) and check existing tags, plugins and tag manager containers. If the correct stream already receives one page view per load, keep the current installation.
4. Install the tag **once**. Follow the stream's installation instructions. Account for your site's consent requirements before sending analytics events.

   | Website | Where to install |
   | --- | --- |
   | HTML or static site | Insert the complete Google tag once in the shared `<head>`, rebuild and deploy |
   | Next.js or React | Use the root layout or single document entry. Check client-side navigation for double page views |
   | WordPress or Shopify | Use one supported integration or theme location. Check existing marketing plugins first |
   | Google Tag Manager | Configure a single Google tag for the measurement ID, preview it, then publish the authorized container |
   | Cloudflare, Vercel, Netlify or another host | Redeploy the site that receives visitors. The OpenRankLab Worker only reads reports |

5. Open your site in another tab, consent where appropriate and check **Realtime** or **DebugView**. Verify that one navigation produces one expected `page_view`. Check ad blockers and consent settings if no events arrive.
6. Connect the property in OpenRankLab. A valid connection may show no organic traffic until a visitor comes from organic search and the reporting data finishes processing.

<details>
<summary><strong>Set up GA4 with AI</strong> · Copy and replace example.com</summary>

```text
Use browser control to help me configure GA4 for https://example.com. Ask me
to sign in. Check existing accounts, properties, web streams, Tag Manager,
plugins and deployed Google tags before suggesting changes. Identify my
framework and hosting provider. If necessary, guide me through a property,
reporting time zone, currency and Web stream. Show me where the measurement
ID appears. Propose exactly one consent-aware installation. Ask before editing,
publishing, billing or deploying. Verify one page_view per navigation in Tag
Assistant and Realtime or DebugView. In my OpenRankLab project, connect GA4
read-only and let me approve consent. Select the property and check the
organic traffic report. Never include credentials or tokens in the transcript.
```
</details>

Google guides for [Analytics setup](https://support.google.com/analytics/answer/9304153?hl=en) and [DebugView](https://support.google.com/analytics/answer/7201382?hl=en).

### Compare the dashboard with Google

Start by checking the project, Google account and property in **Integrations**. Match the dates shown on each card. The default 28-day periods can end on different days.

| OpenRankLab card | Match these settings | What to compare |
| --- | --- | --- |
| [Google Search](app/src/server/features/gsc/searchAnalytics.ts) | Search Console → Performance → Search results. Choose Web and the same property. Clear unrelated filters. The default end date is three days before today to allow for reporting lag | Clicks, impressions, click-through rate and average position. Use the report totals. A sum of visible query rows can omit [anonymized searches](https://developers.google.com/search/blog/2022/10/performance-data-deep-dive) |
| [Organic traffic](app/src/server/features/analytics/analyticsDates.ts) | GA4 → Reports → Acquisition → [Traffic acquisition](https://support.google.com/analytics/answer/12923437?hl=en). Use the same property time zone and the previous 28 complete days through yesterday. Set **Session default channel group** to **Organic Search** | Sessions, active users, engagement rate and key events. A report covering every traffic channel will show different values |

Check for property changes, processing delays, time-zone differences and report filters before reconnecting. Search clicks and analytics sessions measure different events. A click can reach a page without producing a measured session. Keep private report exports and screenshots out of public issues.

### What if Google disconnects after a week?

Google access tokens normally expire. OpenRankLab requests offline access and renews them on the server. Your encrypted refresh token survives closing the browser, restarting the Worker and deploying a new version.

**External + Testing** is different. For the reporting scopes above, Google normally expires a Testing refresh token after **seven days**. Read [Google's token expiration rules](https://developers.google.com/identity/protocols/oauth2#expiration).

- To stay in Testing, keep your account on the test-user list and reconnect the affected service when prompted.
- For ongoing access, check **Google Auth Platform → Audience**. Review the impact on all clients in that project before choosing **In production**. Complete any required verification. Update the status in OpenRankLab, then reconnect to request a fresh grant. Changing a label in OpenRankLab cannot change Google's policy.
- If Google is temporarily unavailable or rate-limits a request, wait and retry. Your saved connection remains in place.
- If access was revoked, reconnect the Google account, reselect the property if needed and refresh the report. Never rotate your encryption key to fix an OAuth error.

### Mobile apps

Choose **Mobile App ASO → Dashboard**. Select a country, paste a store link or ID and click **Track**. Start with a public listing if you want to explore without connecting anything.

| Store | Example listing | Paste this ID |
| --- | --- | --- |
| Apple App Store | [Facebook for iOS](https://apps.apple.com/us/app/facebook/id284882215) | `284882215` |
| Google Play | [Facebook for Android](https://play.google.com/store/apps/details?id=com.facebook.katana) | `com.facebook.katana` |

- **Overview** shows public listing text, screenshots, ratings, version and release notes where available.
- **Keywords** explores suggestions and the top results. Popularity, difficulty and opportunity are estimates on a 0–100 scale derived from autocomplete and competition. Stores do not publish search volumes here.
- **Rank tracking** saves keywords for that app and country. Run a check, then check again later to see the line chart. The usual search depth is up to 30 Play results or 200 iOS results. An absent rank means the app was outside the returned results.
- **Reviews**, **Competitors** and **Listing** help you find recurring feedback and gaps, then draft copy against store character limits. Drafts never publish to the stores.
- **Top charts** compares categories and markets. Store availability and rate limits vary. No developer console keys are required for these public views.

<details>
<summary><strong>See the two Facebook listings side by side</strong></summary>

![The two public Facebook listings and tracked keywords in OpenRankLab](docs/screenshots/stores.png)

This is a live example from the United States storefront. Your results depend on the date and country. If Apple limits its search API, OpenRankLab tries the public listing or search page. A shorter result set can leave an app unlisted even when its rank has not changed.

</details>

### Other providers

Open **Integrations** and choose the provider. Save a separate key with the smallest available permissions. Test before running a billable report. Confirm current rates in the linked provider dashboard.

| Provider | How to connect | When it costs money |
| --- | --- | --- |
| [Cloro](https://cloro.com/docs/api-reference/endpoint/get-credits) | Create an API key, select Cloro as the search provider if desired and test the balance. Use Treg for other research. | Supported SERP requests consume credits |
| [OpenRouter](https://openrouter.ai/keys) | Create a restricted key, choose a model ID available to your account, save it and test the key. | Per model, token and rate limits |
| [Context.dev](https://www.context.dev/) | Create an API key, save it and verify access. Select JavaScript rendering only for pages that need it. | Rendering and provider-backed research can consume credits |
| [Google Maps](https://console.cloud.google.com/apis/library/tile.googleapis.com) | Use a separate billing-enabled project only if approved. Enable Map Tiles API, restrict the server key to that API and set quotas. Save the key and review the test prompt. | Map sessions and tile usage follow Google's current pricing |

### Alternative analytics

Choose your website and open **Project settings → Integrations**. Connect only a source you already operate. The tracking script belongs on your website.

| Provider | Credentials and verification |
| --- | --- |
| [Plausible](https://plausible.io/docs/stats-api) | Under Account settings → API keys create a Stats API key. Choose the cloud service or your compatible HTTPS instance and enter the site domain, e.g. `example.com`. Save and check the site report. |
| [PostHog](https://posthog.com/docs/api) | Create a **personal** API key with read access to projects and queries. Select the correct region or HTTPS address, test the key, then select the project. A client-side capture token will not work. |
| [Umami](https://umami.is/docs/api) | Under Settings → API keys, create a key with access to the site. Select Cloud or a compatible self-hosted installation, test and pick your website. |

API access and quotas depend on each provider's plan and server version. Self-hosted URLs must be publicly reachable over HTTPS. Do not expose a private service to bypass the address checks.

### Connect an AI agent

The setup prompts in **Integrations** work without an agent connection. Connect an agent when you want it to query the dashboard directly.

1. Open **Agent setup** in the SEO sidebar. Choose **Copy setup prompt** for Claude Code or Codex, or copy a server URL for manual setup.
2. Choose a client that supports **Streamable HTTP** with an **Authorization** header. Register only the tools you need. Use your installation’s own origin.

   | Server | URL | First read-only call |
   | --- | --- | --- |
   | Website SEO | `https://example.com/mcp` | `list_projects` |
   | Mobile App ASO | `https://example.com/aso/mcp` | `list_tracked_apps` |

3. For Cloudflare, run `npm run access -- mcp` in the checkout used to install the dashboard. On macOS this copies the separate MCP key. On other platforms it tells you where to find the protected file. For a container, use your deployment’s MCP key.
4. Save the key in the client’s secret store as `OPENRANKLAB_MCP_TOKEN`. Configure the client to send it as a Bearer token. Never paste an actual key in a chat, a Git file or an issue.
5. List tools, then try the read-only call above. A `401` usually means the client omitted the Bearer token or sent the owner key. If the client cannot set a header, use another compatible client.

You can also ask the website agent to call `whoami`. It reports the connection and permissions. If Treg is configured, it makes a free balance request and returns `tregBalanceUsd`. An unavailable balance is `null`. A confirmed zero means the check worked and the team has no remaining credit.

> [!WARNING]
> The MCP key gives an agent access to private data, project changes and billable operations. Enable approval for writes and paid calls in your client. Keep existing connections separate.

#### Optional OpenSEO skills

The **Skills** tab links to the original [OpenSEO workflows](https://github.com/every-app/open-seo). Review the files and permissions before installing any. The **Copy update prompt** action asks your agent to check for changes and preserve your own edits. Keep the two server URLs and credentials above when using a skill.

## Architecture and privacy

OpenRankLab preserves the TypeScript, React, TanStack, Vite and Drizzle application from OpenSEO and the store analysis and ranking algorithms from OpenASO. The repository keeps application code in [app/](app/) and operational guides in [docs/](docs/).

| Component | Responsibility |
| --- | --- |
| Worker and Static Assets | Serve the dashboard, authenticated APIs and OAuth callbacks |
| Dedicated audit Worker | Run crawls in isolation with a per-audit scratchpad |
| D1 | Store projects, sessions, encrypted credentials, ranking history and chunked report objects |
| KV | Cache reusable data |
| Workflows and Cron Triggers | Run audits, schedules, rank checks and cleanup |

A small personal deployment can fit [Cloudflare's free allowances](https://developers.cloudflare.com/workers/platform/pricing/). Check [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [KV pricing](https://developers.cloudflare.com/kv/platform/pricing/) before scheduling large jobs. Provider billing is separate.

- The owner key protects the private dashboard. MCP clients use a different key. Session cookies are Secure and HttpOnly.
- Google consent is requested separately for each service. Saved credentials and grants are encrypted server-side. The database and keys must be backed up separately.
- A connected provider receives the data needed to answer the action you request. Do not submit confidential terms to a third party without reviewing its policy.
- Keep secrets out of Git, screenshots, issue reports and AI prompts. Revoke a leaked provider key at the provider, then replace it in Integrations.

See [architecture and dependency decisions](docs/ARCHITECTURE.md) for the request flow, store adapters, provider boundaries and scheduling.

## Updating

Run these commands from the original checkout. Back up the database and the installation keys before applying migrations.

```sh
npm run backup
git pull --ff-only
npm ci
npm run deploy
npm run test:e2e
```

The last command checks the deployed Worker using Chrome and your own installation keys. See [operations and recovery](docs/OPERATIONS.md) for backup verification, restoring a checkout, Worker rollback, D1 Time Travel and container snapshots. Keep the printed backup path private. Verify sign-in, a saved project and each connected data source after deployment. If a release fails, restore a compatible Worker version using [Cloudflare rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/). Worker rollback does not revert D1. Use [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) for a database incident after preserving the current state.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| Cloudflare permission or account error | Run `npm run login`, confirm the account, then retry setup from the same directory |
| Name already taken | Confirm you have the correct installation backup. Never overwrite another Worker |
| Sign-in key rejected | On Cloudflare use `npm run access` from your deployment checkout. Locally use the `OWNER_KEY` in `app/.local/local-access.env`. Keep the MCP key separate |
| `redirect_uri_mismatch` | Compare the HTTPS address, callback path and trailing slash with **Google Cloud → Clients** |
| Google access blocked | Confirm the account is a test user, the requested API is enabled and the site or property is accessible |
| Empty property list | Check the signed-in Google account, the site's verification status and both GA4 APIs |
| Connection expired | Follow the [seven-day reconnection guide](#what-if-google-disconnects-after-a-week) |
| GA4 looks doubled | Check for a tag in both the template and Tag Manager and verify each navigation in DebugView |
| App missing or store busy | Check platform, storefront and app ID. Wait before retrying if the store limits requests |
| No historical rank graph yet | Add a keyword and collect at least two successful observations |
| Treg token missing or rejected | Click **Connect Treg** in the search error, check the [team key](https://treg.to/app#orgs/keys) and test the connection |
| Treg balance empty | Check [Billing](https://treg.to/app#orgs/billing) for the team that owns the token. Only add funds if you want to run paid searches |
| SEO provider unavailable | Check the saved key, account limits and balance. Other independent tools remain available |

## Contributing

Start with [Contributing](.github/CONTRIBUTING.md) and the [feature inventory](docs/FEATURE_PARITY.md). See the [changelog](docs/CHANGELOG.md) for release notes. Report sensitive problems through the [security policy](.github/SECURITY.md). Public issues should include only neutral examples and redacted screenshots.

## Credits and licenses

| Source | What OpenRankLab uses | License |
| --- | --- | --- |
| [OpenSEO](https://github.com/every-app/open-seo) 0.1.36 by Ben Senescu | Dashboard, research tools, website audits, reports, analytics, workflows and MCP | [MIT](LICENSE) |
| OpenASO 1.0.0 | Mobile interface, store discovery, scoring, reviews, competitors, recommendations, tracking and MCP | [MIT](LICENSE) |
| [google-play-scraper](https://github.com/facundoolano/google-play-scraper) and [app-store-scraper](https://github.com/facundoolano/app-store-scraper) | Adapted parsing code for public store listings | [Google Play notice](docs/notices/google-play-scraper.txt) · [Apple notice](docs/notices/app-store-scraper.txt) |

OpenRankLab and OpenASO are released under the [MIT License](LICENSE). The original OpenSEO copyright notice is preserved in the same file. See [third-party notices](docs/notices/) for vendored code and fonts. Store names and trademarks belong to their respective owners.
