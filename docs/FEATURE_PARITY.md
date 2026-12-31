# Feature coverage

OpenRankLab is based on [OpenSEO](https://github.com/every-app/open-seo) 0.1.36 by Ben Senescu. OpenASO 1.0.0 was created by the OpenRankLab maintainer, inspired by OpenSEO. This inventory tracks their self-hosted features against the current installation.

**Extracted** means the original implementation is present. **Adapted** indicates changes for authentication, Workers, persistence, provider access or the unified interface. Each row describes the extent of verification. Opening a page checks navigation and rendering. An actual provider result requires a separate check.

[Website SEO](#website-seo) · [Mobile ASO](#mobile-aso) · [Verification](#verification) · [Source index](#source-index)

## Website SEO

| Area | Inventory | State |
| --- | --- | --- |
| Workspace | Create, select, update, archive, restore and delete projects, saved selection, project website, onboarding, menus and theme | Adapted · sign-in, creation, switch and restore verified on Workers |
| Project context | Brand and website context, market, location, language, audience, rivals, research goals and history | Extracted · editor opened |
| Dashboard | Time series, date range and comparison, search and organic traffic, rankings, audit and activity cards, activation and drill-downs | Adapted · navigation and empty states checked. All eight dashboard metrics matched a live reference over the same dates |
| Keyword research | Keyword and bulk input, language and country, volume, CPC, difficulty, intent, trends, suggestions, related terms, questions, SERPs, filters and exports | Adapted · Treg setup and missing-key recovery verified. Paid lookup pending |
| Saved keywords | Lists, imports, search, tags, selection, exports, removals and transfers to tracking | Adapted · free import, header and duplicate removal, tags, reload, CSV and Excel downloads checked. Paid metrics require Treg |
| Domain overview | Domain, subdomains, subfolder and exact URL scopes, organic metrics, competitors, page and keyword tables, market and sorting | Adapted · screen opened. Paid Treg data required |
| Backlinks | Link and referring-domain profile, summaries, filters, anchored links, drill-downs, pagination, downloadable results and saved lookups | Adapted · screen opened. Paid Treg data required |
| SERP tracking | Multiple trackers, devices, market and location, schedules, history and movement charts, share of voice, competitors, pins, costs and manual checks | Adapted · screen opened. Live scheduled runs need provider credit |
| Local SEO | Business and location selection, grids, distance units, maps and tiles, local competitors, rank heatmaps, schedules and run history | Extracted · screen opened. Maps and live ranks need credentials |
| Site audit | Crawl scope, rate, page limit, robots and sitemaps, redirects, canonicals, structured data, content, internal links, duplicate and cross-page analysis, health score, issue detail and fixes | Adapted · HTML audit completed on Workers. Issues and recommendations displayed |
| Audit operations | HTML and optional JavaScript rendering, signed crawler access, Lighthouse, run comparison, progress, cancellation, stale run handling, recurring audits, exports and cleanup | Adapted · CSV downloaded. External rendering, Lighthouse and recurrence need further checks |
| Search Console | OAuth, properties, account and project links, queries, pages, date comparisons, countries, devices, trends, brand filters, AI search, recommendations and exports | Adapted · guide, OAuth request, rejection and replay checks passed. Read-only consent, domain property and dashboard checked |
| Analytics | GA4 OAuth, accounts, properties, traffic, landing pages, conversions, engagement, audience, ecommerce, events, site search, opportunities and date comparisons | Adapted · guide, OAuth request, rejection and replay checks passed. Live consent, property selection and organic traffic checked |
| Other analytics | Plausible, PostHog and Umami connection forms, encrypted keys, hosted or supported custom origins, connection testing, property selection and disconnection | Extracted · provider credentials required for end-to-end testing |
| AI search | Brand lookup, prompt explorer, visibility research, keyword tracking, citations, responses, competitor mentions, trend charts, schedules and export retention | Adapted · screens opened. Live completion and paid research require keys |
| Reports | Custom reports, reusable templates, rich widgets, HTML, raw data, maps, snapshots, sharing links, embeds, downloads, weekly report workflow and year-in-review | Extracted · screen opened. Owner-only access applies to links and embeds. Hosted mail delivery inactive |
| Web tools | Scraping, page insights, IndexNow, SERP, jobs, company and people research, website information and MCP access | Extracted · authenticated MCP discovery and read operations verified. Provider calls pending |
| Settings | Currency and unit preferences, theme, website integrations, crawler settings, project-specific options and AI setup | Adapted · theme and workspace persisted. Encrypted fixture survived redeployment |
| Provider access | Treg prepaid access, paid-query approval, saved/refresh modes, balance, Cloro SERPs, OpenRouter, Context.dev, Google Maps, PageSpeed and public exchange rates | Adapted · guides checked live. Live rejection checked with an invalid Treg token. A real balance matched team billing |
| Background work | Audit and rank workflows, local checks, AI checks and retention, cron, watchdog, weekly report generation and caches | Adapted · scheduled triggers deployed and an audit workflow completed. Recurring execution is separate |

## Mobile ASO

| Area | Inventory | State |
| --- | --- | --- |
| Portfolio | Multiple applications per store and market, store ID or URL, individual and developer imports, removal, selection, weekly movers | Adapted · both stores added and reopened. Developer results retrieved |
| Keyword research | Store autocomplete, reach, prefix/position, market strength, weighted popularity and difficulty, opportunity, live top ten and leader | Adapted · both stores checked. Scores remain estimates |
| Top charts | Free, paid and grossing, country and category, ordering, recurring title words | Adapted · US charts, sorting and CSV checked on both stores |
| Overview | Metadata, icon, developer, category, price, ratings and histogram, screenshots, installs, version, dates, description and release notes | Adapted · both public listings checked |
| Rank tracking | Add/remove keywords, manual and daily checks, top 30 Play or top 200 iOS, seven-day changes, best position, latest 30 samples, graph and competitor drill-down | Adapted · manual checks, two-point history, competitor tables and CSV verified on both stores. Daily selection unit-tested |
| Reviews | Up to 150 Play or 100 iOS reviews, rating filters, one vote per review, positive and negative token counts | Adapted · review feeds and interface checked on both stores |
| Competitors | Similar apps, fallback discovery and missing title/subtitle terms | Adapted · results and tabs checked for both stores |
| Listing | Length limits, title and subtitle presence, partial word coverage, keyword occurrences and density, tips, suggestions and draft counters | Adapted · analysis API and listing editor opened for both stores |
| Store data | Google Play pages and public search, Apple Search/Lookup, ratings, hints, public subtitle and review feeds | Adapted · both stores checked. Apple fallback may return fewer results |
| Operator tools | Streamable HTTP MCP, shared read-only Treg balance and checkout link, background rank collection and persistence | Adapted · MCP discovery, project and app reads, and `whoami` with no token checked. Real balance needs a Treg token |

## Verification

| Check | Evidence and limits |
| --- | --- |
| [Build and CI](../.github/workflows/ci.yml) | Node.js install, Worker bundle, route drift, TypeScript, lint, isolated tests, Compose validation and Linux image build. No live server or provider keys are used in CI |
| [Cloudflare check](../app/scripts/verify-cloudflare.mjs) | Owner sign-in, unauthorized routes, disallowed signup, origin checks, session logout and replay, OAuth errors, MCP, both wizard paths, Google recovery links, setup guides, AI copy controls and desktop/mobile navigation |
| Website and mobile flows | Neutral website, second project, both Facebook storefronts, search and recommendations, reviews, charts, listing analysis, manual rank history, exports and project restoration exercised on Workers |
| [Google](../app/src/server/features/google/) | Simulated token and migration tests. An isolated placeholder client was saved on a test deployment. Browser interception verified both authorization URLs, read-only scopes, state, PKCE and denial handling. The placeholder was removed. A dedicated Web client connected both reporting services. Both sets of four dashboard indicators matched an independent reference and persisted through a Worker update. Renewal and expiry are covered by isolated tests |
| [Treg](../app/src/server/lib/dataforseo/treg.ts) | Checked 55 operation paths against the [public catalog](https://treg.to/catalog). Tested save, rejection and removal with an invalid token on Workers. A real team balance matched the provider to the cent. No paid research was run |
| [Persistence](OPERATIONS.md) | A fresh checkout refused to adopt existing Cloudflare resources. Applied migrations skipped on repeated deploys. Neutral website and app projects, ranks, settings and an encrypted credential fixture persisted. A private D1 export restored into an empty in-memory SQLite database with successful integrity and foreign-key checks. Remote disaster recovery remains an operator procedure |
| [Alternative hosts](HOSTING.md) | Runtime configuration and container build verified. Container, VPS, AWS and Railway startup and persistence need environment-specific verification |

### Known differences

- A single owner controls this installation. Shared report and embed URLs require authorization. Public signup, the hosted payment system, hosted email campaigns and account referrals are inactive.
- A Treg team token is the only credential for the commercial keyword, domain and backlink feed. The original request schemas and database names remain for compatibility. Live reports depend on Treg coverage. Other optional integrations are independent.
- ASO uses public store responses. The maximum search depth is a request limit. Store throttling, regional availability and shorter Apple web results can reduce it. Absence from the returned results does not prove a specific lower rank. Rankings and weekly comparisons need observations over time.
- The scheduler claims up to six due mobile keywords per 15-minute tick, with a 23-hour freshness window and an hour between failed attempts. Large portfolios can take longer. Provider-based website schedules consume credits when enabled.
- Google reports are fetched through their original reporting services. Connection storage survives Worker updates when the installation keeps the same D1 database and encryption key. Google can still revoke or expire consent. See [reconnect instructions](../README.md#what-if-google-disconnects-after-a-week).

## Scope

The launcher, machine login services, existing databases and cloud snapshots are outside the product. A self-hosted install has its own identity, persistence and secrets. The commercial hosted service's payments, signups, marketing, analytics heartbeat and managed gateway are outside the personal installation. Optional providers are independent. ASO keyword research does not use a paid keyword-volume feed.

## Source index

The following operations supplement the feature inventory. Names identify callable source implementations. Individual operations can require a provider or belong to an upstream hosted mode.

### Server functions

- [account-deletion](../app/src/serverFunctions/account-deletion.ts) — `getAccountDeletionStatus`, `requestAccountDeletion`
- [ai-search](../app/src/serverFunctions/ai-search.ts) — `explorePrompt`
- [ai-visibility](../app/src/serverFunctions/ai-visibility.ts) — `generateAiVisibilityPrompts`, `researchAiVisibilityPrompts`, `getAiResearchSetup`, `startAiResearchSetup`, `listAiResearchKeywords`, `updateAiResearchKeywords`, `getAiVisibilityTracker`, `saveAiVisibilityTracker`, `estimateAiVisibilityCost`, `setAiVisibilitySchedule`, `runAiVisibilityCheck`, `getAiVisibilityRun`, `getAiVisibilityResults`, `getAiVisibilitySources`, `getAiVisibilityTrend`, `getAiVisibilityAnswer`, `exportAiVisibilityData`
- [analytics](../app/src/serverFunctions/analytics.ts) — `getAnalyticsDashboardReport`, `getProjectAnalyticsSources`, `setActiveAnalyticsProvider`
- [audit](../app/src/serverFunctions/audit.ts) — `startAudit`, `getAuditStatus`, `getAuditSummary`, `getAuditPages`, `getAuditIssues`, `getAuditHistory`, `getCrawlProgress`, `deleteAudit`, `getAuditCapabilities`, `getAuditSchedule`, `saveAuditSchedule`
- [backlinks](../app/src/serverFunctions/backlinks.ts) — `getBacklinksOverview`, `getBacklinksRows`, `getBacklinksReferringDomains`, `getBacklinksTopPages`
- [billing](../app/src/serverFunctions/billing.ts) — `getBillingAccount`, `createPlanCheckout`, `reportCheckoutStart`, `previewPlanUpgrade`, `upgradePlan`, `createTopUpCheckout`, `setAutoReload`, `createBillingPortalSession`, `listBillingInvoices`, `setInvoiceEmails`, `getBillingUsage`
- [config](../app/src/serverFunctions/config.ts) — `getSeoApiKeyStatus`, `getTregBalance`
- [crawlerAccess](../app/src/serverFunctions/crawlerAccess.ts) — `listCrawlerCredentials`, `saveCrawlerCredential`, `deleteCrawlerCredential`
- [currency](../app/src/serverFunctions/currency.ts) — `getCurrency`, `setCurrency`
- [dashboard](../app/src/serverFunctions/dashboard.ts) — `getDashboardActivation`, `getDashboardOverview`, `dismissDashboardAnalyticsCard`, `dismissDashboardAgentCard`, `setDashboardStepDismissed`, `getDashboardKeywords`, `getDashboardBacklinks`, `getDashboardEmergingQueries`, `getDashboardLinkActivity`
- [distance-unit](../app/src/serverFunctions/distance-unit.ts) — `getDistanceUnit`, `setDistanceUnit`
- [domain](../app/src/serverFunctions/domain.ts) — `getDomainOverview`, `getDomainKeywordSuggestions`, `getDomainKeywordsPage`, `getDomainPagesPage`
- [embeds](../app/src/serverFunctions/embeds.ts) — `getEmbedLink`, `setEmbedLink`
- [everyApp](../app/src/serverFunctions/everyApp.ts) — `getEveryAppAccount`
- [free-prompts](../app/src/serverFunctions/free-prompts.ts) — `checkFreePrompt`
- [ga4](../app/src/serverFunctions/ga4.ts) — `getGa4Connection`, `listGa4Properties`, `setGa4Property`, `disconnectGa4`, `startGa4Link`
- [google-maps](../app/src/serverFunctions/google-maps.ts) — `getLocalMapCopyright`
- [googleAccounts](../app/src/serverFunctions/googleAccounts.ts) — `getGoogleAccountRemovalImpact`, `removeGoogleAccount`
- [gsc](../app/src/serverFunctions/gsc.ts) — `getGscGrantStatus`, `getGscConnection`, `listGscSites`, `setGscSite`, `disconnectGsc`, `startGscLink`
- [indexnow](../app/src/serverFunctions/indexnow.ts) — `getIndexNowSetup`, `checkIndexNowKeyFiles`, `setUpIndexNow`, `submitIndexNowUrls`
- [keywords](../app/src/serverFunctions/keywords.ts) — `researchKeywords`, `saveKeywords`, `getSavedKeywords`, `exportSavedKeywords`, `updateSavedKeywordTags`, `updateSavedKeywordTag`, `deleteSavedKeywordTag`, `removeSavedKeywords`, `refreshSavedKeywordMetrics`, `getSerpAnalysis`, `getKeywordSuggestions`, `generateKeywordSuggestions`
- [lighthouse](../app/src/serverFunctions/lighthouse.ts) — `getAuditLighthouseIssues`, `exportAuditLighthouseIssues`
- [local-seo](../app/src/serverFunctions/local-seo.ts) — `listLocalTrackers`, `lookupLocalBusiness`, `createLocalTracker`, `getLocalTracker`, `updateLocalKeywords`, `updateLocalSettings`, `getScheduledLocalChecksPaused`, `deleteLocalTracker`, `startLocalCheck`, `getLocalScan`
- [mcp-connections](../app/src/serverFunctions/mcp-connections.ts) — `getMcpConsentRequest`, `getMcpConsentPrompt`, `listMcpConnections`, `revokeMcpConnection`
- [middleware](../app/src/serverFunctions/middleware.ts) — `globalServerFunctionMiddleware`, `requireAuthenticatedContext`, `requireProjectContext`
- [onboarding](../app/src/serverFunctions/onboarding.ts) — `getOnboardingAnswers`, `getOnboardingAgent`, `saveOnboardingAnswers`, `dismissGscNudge`
- [organization](../app/src/serverFunctions/organization.ts) — `getOrganizationContext`, `getTeam`, `switchOrganization`, `switchToProjectOrganization`, `sendTeamInvitation`, `setMemberAccess`, `transferOwnership`
- [plausible](../app/src/serverFunctions/plausible.ts) — `getPlausibleConnection`, `connectPlausible`, `disconnectPlausible`
- [posthog](../app/src/serverFunctions/posthog.ts) — `getPosthogConnection`, `listPosthogProjects`, `connectPosthog`, `disconnectPosthog`
- [product-updates](../app/src/serverFunctions/product-updates.ts) — `setProductUpdatesOptIn`
- [projectContext](../app/src/serverFunctions/projectContext.ts) — `getProjectContext`, `updateProjectContext`
- [projectWebsite](../app/src/serverFunctions/projectWebsite.ts) — `saveProjectWebsiteSetup`
- [projects](../app/src/serverFunctions/projects.ts) — `getProjects`, `createProject`, `updateProject`, `saveOnboardingWebsite`, `archiveProject`, `getArchivedProjects`, `restoreProject`, `deleteArchivedProject`, `getProjectAccess`, `rememberLastProject`
- [rank-tracking](../app/src/serverFunctions/rank-tracking.ts) — `getRankTrackingConfigs`, `getRankTrackingConfigSummaries`, `getScheduledRankChecksPaused`, `createRankTrackingConfig`, `updateRankTrackingConfig`, `triggerRankCheck`, `getLatestRankResults`, `getLatestRankRun`, `estimateRankCheckCost`, `addTrackingKeywords`, `removeTrackingKeywords`, `setTrackingKeywordsPinned`, `refreshTrackingKeywordMetrics`, `getRankKeywordHistory`, `getRankConfigTrend`, `getRankPositionMatrix`
- [reportTemplates](../app/src/serverFunctions/reportTemplates.ts) — `listReportTemplates`, `saveReportTemplate`, `deleteReportTemplate`
- [reports](../app/src/serverFunctions/reports.ts) — `listReports`, `getReport`, `shareReport`, `unshareReport`, `deleteReport`
- [searchPerformance](../app/src/serverFunctions/searchPerformance.ts) — `getSearchPerformanceReport`, `getSearchPerformanceOpportunities`, `getSearchPerformanceTable`, `exportSearchPerformanceTable`, `getSearchPerformanceChanges`, `getSearchPerformanceDetail`
- [serp-locations](../app/src/serverFunctions/serp-locations.ts) — `searchSerpLocations`, `prewarmSerpLocations`
- [stripe-projects](../app/src/serverFunctions/stripe-projects.ts) — `getStripeProjectsLoginAccount`
- [terms](../app/src/serverFunctions/terms.ts) — `acceptTermsUpdate`
- [umami](../app/src/serverFunctions/umami.ts) — `getUmamiConnection`, `listUmamiWebsites`, `connectUmami`, `disconnectUmami`
- [workspace](../app/src/serverFunctions/workspace.ts) — `getWorkspaceMergeStatus`, `mergeLegacyWorkspaces`
- [wrapped](../app/src/serverFunctions/wrapped.ts) — `getSeoWrapped`, `getSeoWrappedPopup`, `markSeoWrappedSeen`

### SEO MCP tool definitions

- [add-rank-tracking-keywords](../app/src/server/mcp/tools/add-rank-tracking-keywords.ts) — `add_rank_tracking_keywords`
- [ai-visibility-tools](../app/src/server/mcp/tools/ai-visibility-tools.ts) — `generate_ai_visibility_prompts`, `complete_ai_research_setup`, `research_ai_visibility_prompts`, `get_ai_visibility_tracker`, `save_ai_visibility_tracker`, `estimate_ai_visibility_cost`, `set_ai_visibility_schedule`, `run_ai_visibility_check`, `get_ai_visibility_run`, `get_ai_visibility_results`, `get_ai_visibility_answer`, `get_ai_visibility_sources`, `get_ai_visibility_trend`, `export_ai_visibility_data`
- [analytics-tools](../app/src/server/mcp/tools/analytics-tools.ts) — `get_analytics_organic_overview`, `get_analytics_organic_landing_pages`, `get_analytics_traffic_acquisition`, `get_analytics_conversions`, `get_google_analytics_page_performance`, `get_search_opportunities`, `get_google_analytics_ecommerce_performance`, `get_google_analytics_site_search`, `get_google_analytics_audience_breakdown`, `get_google_analytics_measurement_health`
- [archive-project](../app/src/server/mcp/tools/archive-project.ts) — `archive_project`
- [archive-rank-tracker](../app/src/server/mcp/tools/archive-rank-tracker.ts) — `archive_rank_tracker`
- [company-research-tools](../app/src/server/mcp/tools/company-research-tools.ts) — `search_news`, `get_brand_profile`
- [create-project](../app/src/server/mcp/tools/create-project.ts) — `create_project`
- [create-rank-tracker](../app/src/server/mcp/tools/create-rank-tracker.ts) — `create_rank_tracker`
- [Treg research tools](../app/src/server/mcp/tools/dataforseo-research-tools.ts) — `get_ranked_keywords`, `search_local_businesses`, `get_local_serp_results`, `get_google_business_questions`, `find_serp_competitors`, `get_keyword_metrics`
- [estimate-rank-tracker-cost](../app/src/server/mcp/tools/estimate-rank-tracker-cost.ts) — `estimate_rank_tracker_cost`
- [explore-prompt](../app/src/server/mcp/tools/explore-prompt.ts) — `explore_prompt`
- [get-backlinks-overview](../app/src/server/mcp/tools/get-backlinks-overview.ts) — `get_backlinks_overview`
- [get-backlinks-profile](../app/src/server/mcp/tools/get-backlinks-profile.ts) — `get_backlinks_profile`
- [get-domain-keyword-suggestions](../app/src/server/mcp/tools/get-domain-keyword-suggestions.ts) — `get_domain_keyword_suggestions`
- [get-domain-overview](../app/src/server/mcp/tools/get-domain-overview.ts) — `get_domain_overview`
- [get-local-rank-tracker](../app/src/server/mcp/tools/get-local-rank-tracker.ts) — `get_local_rank_tracker`
- [get-rank-history](../app/src/server/mcp/tools/get-rank-history.ts) — `get_rank_history`
- [get-rank-tracker](../app/src/server/mcp/tools/get-rank-tracker.ts) — `get_rank_tracker`
- [get-report-format](../app/src/server/mcp/tools/get-report-format.ts) — `get_report_format`
- [get-serp-results](../app/src/server/mcp/tools/get-serp-results.ts) — `get_serp_results`
- [get-suggested-keywords](../app/src/server/mcp/tools/get-suggested-keywords.ts) — `get_suggested_keywords`
- [google-connection-tools](../app/src/server/mcp/tools/google-connection-tools.ts) — `list_search_console_sites`, `set_search_console_site`, `list_google_analytics_properties`, `set_google_analytics_property`
- [list-projects](../app/src/server/mcp/tools/list-projects.ts) — `list_projects`
- [list-saved-keywords](../app/src/server/mcp/tools/list-saved-keywords.ts) — `list_saved_keywords`
- [local-seo-tools](../app/src/server/mcp/tools/local-seo-tools.ts) — `get_business_profile`, `get_business_reviews`, `get_business_updates`, `list_business_categories`, `get_local_rank_grid`
- [people-research-tools](../app/src/server/mcp/tools/people-research-tools.ts) — `search_people`, `enrich_person`
- [pin-rank-tracking-keywords](../app/src/server/mcp/tools/pin-rank-tracking-keywords.ts) — `pin_rank_tracking_keywords`
- [project-context](../app/src/server/mcp/tools/project-context.ts) — `get_project_context`, `update_project_context`
- [project-website](../app/src/server/mcp/tools/project-website.ts) — `research_project_website`, `save_project_website_setup`
- [remove-rank-tracking-keywords](../app/src/server/mcp/tools/remove-rank-tracking-keywords.ts) — `remove_rank_tracking_keywords`
- [remove-saved-keywords](../app/src/server/mcp/tools/remove-saved-keywords.ts) — `remove_saved_keywords`
- [report-sharing-tools](../app/src/server/mcp/tools/report-sharing-tools.ts) — `set_report_sharing`
- [report-template-tools](../app/src/server/mcp/tools/report-template-tools.ts) — `list_report_templates`, `save_report_template`, `delete_report_template`
- [report-tools](../app/src/server/mcp/tools/report-tools.ts) — `save_report`, `list_reports`, `get_report`, `delete_report`
- [research-keywords](../app/src/server/mcp/tools/research-keywords.ts) — `research_keywords`
- [run-rank-tracker](../app/src/server/mcp/tools/run-rank-tracker.ts) — `run_rank_tracker`
- [save-keywords](../app/src/server/mcp/tools/save-keywords.ts) — `save_keywords`
- [scrape-page-tool](../app/src/server/mcp/tools/scrape-page-tool.ts) — `scrape_page`
- [search-console-tools](../app/src/server/mcp/tools/search-console-tools.ts) — `get_search_console_performance`, `inspect_urls`
- [search-google-jobs](../app/src/server/mcp/tools/search-google-jobs.ts) — `search_google_jobs`
- [search-serp-locations](../app/src/server/mcp/tools/search-serp-locations.ts) — `search_serp_locations`
- [set-rank-tracker-schedule](../app/src/server/mcp/tools/set-rank-tracker-schedule.ts) — `set_rank_tracker_schedule`
- [site-audit-cleanup-tools](../app/src/server/mcp/tools/site-audit-cleanup-tools.ts) — `list_site_audits`, `delete_site_audit`
- [site-audit-tools](../app/src/server/mcp/tools/site-audit-tools.ts) — `run_site_audit`, `get_audit_status`, `get_audit_issues`, `get_audit_pages`, `get_audit_lighthouse`
- [submit-indexnow-urls](../app/src/server/mcp/tools/submit-indexnow-urls.ts) — `submit_indexnow_urls`
- [update-ai-research-keywords](../app/src/server/mcp/tools/update-ai-research-keywords.ts) — `update_ai_research_keywords`
- [web-insights-tools](../app/src/server/mcp/tools/web-insights-tools.ts) — `search_companies`, `get_website_styleguide`, `research_web`
- [web-research-tools](../app/src/server/mcp/tools/web-research-tools.ts) — `search_web`, `map_website`, `crawl_website`
- [widget-tools](../app/src/server/mcp/tools/widget-tools.ts) — `show_search_console_performance`, `show_serp_results`

### ASO MCP tool definitions

`research_keywords`, `get_keyword_metrics`, `search_store`, `get_app`, `list_developer_apps`, `find_competitors`, `get_reviews`, `get_top_charts`, `analyze_listing`, `get_rank`, `list_tracked_apps`, `track_app`, `add_tracked_keywords`, `remove_tracked_keyword`, `run_rank_check`
