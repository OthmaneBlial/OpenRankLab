import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";
import { globalServerFunctionMiddleware } from "@/serverFunctions/middleware";
import { reloadForNewDeploy } from "@/client/lib/reloadForNewDeploy";
import { askToSpend, refreshTregBalance } from "@/client/lib/costApproval";
import { withCostGate } from "@/server/lib/costApproval";
import { spendsOwnTregCredit } from "@/server/lib/provider-access";

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// Every server function answer names the build that sent it. A tab opened
// before a deploy still runs the old build, and the new server's answers can
// break it: a field the deploy renamed (the old dashboard read
// `activation.ga4` after it became `activation.analytics`), or a server
// function it removed. On a different build the tab reloads instead.
const BUILD_HEADER = "x-openseo-build";

const buildHeaderMiddleware = createMiddleware().server(
  async ({ next, handlerType }) => {
    if (handlerType !== "serverFn") return next();
    try {
      const result = await next();
      result.response.headers.set(BUILD_HEADER, import.meta.env.BUILD_ID);
      return result;
    } catch (error) {
      // TanStack throws for a server function ID this build doesn't have, and
      // its request handler would turn that into a 500 without the header.
      // This has to run as request middleware: by the time startHandler
      // returns, the error is already a 500.
      if (
        error instanceof Error &&
        error.message.startsWith("Server function info not found")
      ) {
        return new Response("This page is out of date. Reload to continue.", {
          status: 409,
          headers: {
            "Content-Type": "text/plain",
            [BUILD_HEADER]: import.meta.env.BUILD_ID,
          },
        });
      }
      throw error;
    }
  },
);

// How a paid lookup asks first: the server answers an unapproved request with
// its price, and the browser sends it again once the person agrees.
const COST_HEADER = "x-openseo-cost-usd";
const COST_APPROVED_HEADER = "x-openseo-cost-approved";

const costApprovalMiddleware = createMiddleware().server(
  async ({ next, request, handlerType }) => {
    if (handlerType !== "serverFn" || !(await spendsOwnTregCredit()))
      return next();
    const lookup = import.meta.env.OPENSEO_SAVED_SEARCHES
      ? request.headers.get("x-openseo-lookup")
      : null;
    const { result, costUsd } = await withCostGate(
      request.headers.has(COST_APPROVED_HEADER),
      () => next(),
      lookup === "saved" || lookup === "refresh" ? lookup : undefined,
    );
    if (costUsd > 0) result.response.headers.set(COST_HEADER, String(costUsd));
    return result;
  },
);

export const startInstance = createStart(() => ({
  requestMiddleware: [
    csrfMiddleware,
    buildHeaderMiddleware,
    costApprovalMiddleware,
  ],
  functionMiddleware: globalServerFunctionMiddleware,
  serverFns: {
    // Client-side only.
    fetch: async (input, init) => {
      const response = await fetch(input, init);
      const build = response.headers.get(BUILD_HEADER);
      if (build !== null && build !== import.meta.env.BUILD_ID) {
        if (!reloadForNewDeploy()) {
          throw new Error("This page is out of date. Reload to continue.");
        }
        // Never settle, so this build's code doesn't run on the other
        // build's answer while the page reloads.
        return new Promise<never>(() => {});
      }
      const costUsd = Number(response.headers.get(COST_HEADER));
      if (!costUsd || !(await askToSpend(costUsd, init?.signal))) {
        return response;
      }
      const headers = new Headers(init?.headers);
      headers.set(COST_APPROVED_HEADER, "1");
      const paid = await fetch(input, { ...init, headers });
      refreshTregBalance();
      return paid;
    },
  },
}));
