import type { z } from "zod";
import { lookupMode } from "@/server/lib/costApproval";
import { AppError } from "@/server/lib/errors";
import { BACKLINKS_PAGE_SIZES } from "@/types/schemas/backlinks";
import {
  backlinksRowsPageResultSchema,
  referringDomainsPageResultSchema,
  topPagesPageResultSchema,
} from "./backlinksOverviewSchema";
import { buildCacheKey, getCached, setCached } from "@/server/lib/r2-cache";
import { normalizeBacklinksTarget } from "@/server/lib/dataforseo";
import type {
  BacklinksLookupInput,
  BacklinksSpamFilterOptions,
} from "@/types/schemas/backlinks";
import {
  profileBacklinksOverview,
  profileBacklinksRowsPage,
  profileReferringDomainsPage,
  profileTopPagesPage,
  type BacklinksCache,
  type BacklinksRowsPageServiceInput,
  type ReferringDomainsPageServiceInput,
  type TopPagesPageServiceInput,
} from "@/server/features/backlinks/services/backlinksServiceData";
import type { BillingCustomerContext } from "@/server/billing/subscription";

const defaultCache: BacklinksCache = {
  get: (key) => getCached(key, "lookup"),
  set: setCached,
};

type BacklinksPageCacheInput = {
  target: string;
  scope?: BacklinksLookupInput["scope"];
  page: number;
  pageSize: number;
  sortField: string;
  sortOrder: string;
  filters: Record<string, unknown>;
  /** Backlinks rows only: DataForSEO result grouping. */
  mode?: string;
};

function createBacklinksService(cache: BacklinksCache = defaultCache) {
  async function readPage<
    T extends {
      rows: unknown[];
      page: number;
      pageSize: number;
      hasMore: boolean;
    },
  >(
    schema: z.ZodType<T>,
    prefix: string,
    input: BacklinksPageCacheInput,
    billingCustomer: BillingCustomerContext,
    options?: BacklinksSpamFilterOptions,
  ) {
    const criteria = {
      ...buildTargetCacheInput(input, billingCustomer),
      sortField: input.sortField,
      sortOrder: input.sortOrder,
      filters: input.filters,
      ...(input.mode ? { mode: input.mode } : {}),
    };
    const savedOnly = lookupMode() === "saved";
    const hideSpam = options?.hideSpam ?? true;
    const offset = (input.page - 1) * input.pageSize;
    // The domain table has no spam switch. A filtered MCP snapshot is useful
    // when the web snapshot is missing, provided the UI labels it.
    const allowFiltered =
      prefix === "backlinks:referring-domains-page" && !hideSpam;
    for (const filtered of allowFiltered ? [false, true] : [hideSpam]) {
      for (const pageSize of new Set([
        input.pageSize,
        ...BACKLINKS_PAGE_SIZES,
      ])) {
        const page = Math.floor(offset / pageSize) + 1;
        const cacheKey = await buildCacheKey(prefix, {
          ...criteria,
          page,
          pageSize,
          hideSpam: String(filtered),
        });
        const { data } = schema.safeParse(await cache.get(cacheKey));
        if (!savedOnly) return { cacheKey, saved: data };
        if (!data || data.page !== page || data.pageSize !== pageSize) continue;
        const start = offset % pageSize;
        const end = start + input.pageSize;
        // Do not splice different capture dates or present part of a page as complete.
        if (
          (start > 0 && start >= data.rows.length) ||
          (pageSize !== input.pageSize &&
            end > data.rows.length &&
            data.hasMore)
        )
          continue;
        return {
          cacheKey,
          saved: {
            ...data,
            ...(filtered !== hideSpam ? { savedSpamFiltered: true } : {}),
            page: input.page,
            pageSize: input.pageSize,
            rows: data.rows.slice(start, end),
            hasMore: data.hasMore || end < data.rows.length,
          },
        };
      }
    }
    throw new AppError("COST_NOT_APPROVED");
  }

  return {
    async profileOverview(
      input: BacklinksLookupInput,
      billingCustomer: BillingCustomerContext,
    ) {
      const cacheKey = await buildCacheKey("backlinks:overview:v2", {
        ...buildTargetCacheInput(input, billingCustomer),
      });

      return profileBacklinksOverview(cache, cacheKey, input, billingCustomer);
    },
    async profileBacklinksPage(
      input: BacklinksRowsPageServiceInput,
      billingCustomer: BillingCustomerContext,
      options?: BacklinksSpamFilterOptions,
    ) {
      const { cacheKey, saved } = await readPage(
        backlinksRowsPageResultSchema,
        "backlinks:rows-page:v2",
        input,
        billingCustomer,
        options,
      );

      if (saved) return saved;
      return profileBacklinksRowsPage(
        cache,
        cacheKey,
        input,
        billingCustomer,
        options,
      );
    },
    async profileReferringDomainsPage(
      input: ReferringDomainsPageServiceInput,
      billingCustomer: BillingCustomerContext,
      options?: BacklinksSpamFilterOptions,
    ) {
      const { cacheKey, saved } = await readPage(
        referringDomainsPageResultSchema,
        "backlinks:referring-domains-page",
        input,
        billingCustomer,
        options,
      );

      if (saved) return saved;
      return profileReferringDomainsPage(
        cache,
        cacheKey,
        input,
        billingCustomer,
        options,
      );
    },
    async profileTopPagesPage(
      input: TopPagesPageServiceInput,
      billingCustomer: BillingCustomerContext,
    ) {
      const { cacheKey, saved } = await readPage(
        topPagesPageResultSchema,
        "backlinks:top-pages-page",
        input,
        billingCustomer,
      );

      if (saved) return saved;
      return profileTopPagesPage(cache, cacheKey, input, billingCustomer);
    },
  } as const;
}

function buildTargetCacheInput(
  input: BacklinksLookupInput,
  billingCustomer: BillingCustomerContext,
) {
  const normalizedTarget = normalizeBacklinksTarget(input.target, {
    scope: input.scope,
  });

  return {
    organizationId: billingCustomer.organizationId,
    target: normalizedTarget.apiTarget,
    scope: normalizedTarget.scope,
    // Subfolder scope keeps the hostname as the API target, so the path must
    // separate cache entries.
    path: normalizedTarget.path,
    // Same hostname, different result set — and keeping it in the key retires
    // entries written before scopes could exclude subdomains.
    includeSubdomains: normalizedTarget.includeSubdomains,
  };
}

export const BacklinksService = createBacklinksService();
export { createBacklinksService };
