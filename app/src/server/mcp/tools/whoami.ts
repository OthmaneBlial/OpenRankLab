import {
  getOrCreateOrganizationCustomer,
  getUsageCreditsRemaining,
} from "@/server/billing/subscription";
import { mcpResponse } from "@/server/mcp/formatters";
import { type ToolContext } from "@/server/mcp/context";
import {
  isEveryAppServerAuthMode,
  isHostedServerAuthMode,
} from "@/server/lib/runtime-env";
import { optionalMetaOutputSchema } from "@/server/mcp/output-schemas";
import { z } from "zod";
import { getTregBalanceUsd } from "@/server/lib/provider-access";

export const whoamiTool = {
  name: "whoami",
  config: {
    title: "Who am I",
    description:
      "Show the OpenRankLab connection, scopes and Treg team balance in USD, if configured. This balance check is free. Never ask for a token in the chat.",
    inputSchema: {} as Record<string, never>,
    outputSchema: z.looseObject({
      userEmail: z.string(),
      scopes: z.array(z.string()),
      mode: z.enum(["hosted", "self-hosted", "every-app"]),
      creditsRemaining: z.number().nullable(),
      tregBalanceUsd: z.number().nullable().optional(),
      ...optionalMetaOutputSchema,
    }),
    annotations: {
      readOnlyHint: false,
      idempotentHint: true,
      openWorldHint: false,
      destructiveHint: false,
    },
  },
  handler: async (_args: Record<string, never>, context: ToolContext) => {
    const auth = context.auth;
    const isHosted = await isHostedServerAuthMode();
    let creditsRemaining: number | null = null;
    let budgetReached = false;
    if (isHosted) {
      try {
        const customer = await getOrCreateOrganizationCustomer(auth);
        const { monthlyRemaining, topupRemaining, topupBudgetReached } =
          await getUsageCreditsRemaining(customer.id);
        creditsRemaining = monthlyRemaining + topupRemaining;
        budgetReached = topupBudgetReached;
      } catch {
        // Account identity is still available when billing is unavailable.
      }
    }
    const mode = isHosted
      ? "hosted"
      : (await isEveryAppServerAuthMode())
        ? "every-app"
        : "self-hosted";
    const lines = [
      `Account: ${auth.userEmail}`,
      `Mode: ${mode === "every-app" ? "Every App" : mode}`,
      `Scopes: ${auth.scopes.length > 0 ? auth.scopes.join(", ") : "none"}`,
    ];
    let tregBalanceUsd: number | null = null;
    if (mode === "self-hosted") {
      try {
        tregBalanceUsd = await getTregBalanceUsd();
        lines.push(
          tregBalanceUsd === null
            ? "Treg is optional. Configure a team token in Integrations → Treg."
            : `Treg team balance: $${tregBalanceUsd.toFixed(2)} USD.`,
        );
      } catch {
        lines.push(
          "Treg balance unavailable. Use Test connection in Integrations → Treg.",
        );
      }
    }
    if (isHosted) {
      lines.push(
        `Credits remaining: ${creditsRemaining != null ? creditsRemaining.toLocaleString() : "unknown"}`,
      );
      if (budgetReached) {
        lines.push(
          "Top-up credits: paused until the owner raises the monthly auto-reload budget on the Billing page.",
        );
      }
    }
    return mcpResponse({
      text: lines.join("\n"),
      meta: {
        creditsRemaining: creditsRemaining ?? undefined,
      },
      structuredContent: {
        userEmail: auth.userEmail,
        scopes: auth.scopes,
        mode,
        creditsRemaining,
        ...(mode === "self-hosted" && { tregBalanceUsd }),
      },
    });
  },
};
