import { generateText } from "ai";
import { AppError } from "@/server/lib/errors";
import {
  getResearchModel,
  requireOpenRouterCostUsd,
} from "@/server/lib/openrouter";
import {
  aiMentionSpans,
  aiPromptIsBranded,
  ownedAiDomain,
} from "@/server/features/ai-visibility/services/aiVisibilityMatching";
import { safeHostname } from "@/shared/safe-url";
import { isValidDomainHost } from "@/shared/researchScope";

export async function freePromptAnswer(prompt: string) {
  if (!import.meta.env.OPENSEO_FREE_PROMPTS) throw new AppError("FORBIDDEN");
  const result = await generateText({
    model: await getResearchModel("low"),
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(30_000),
    maxOutputTokens: 1024,
    system:
      "Answer in the language of the question. Be concise and specific. You have no live web search. Do not invent sources or links.",
    prompt,
  }).catch(() => {
    throw new AppError("UPSTREAM_UNAVAILABLE");
  });
  const text = result.text
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, "")
    .trim();
  if (!text || (await requireOpenRouterCostUsd(result.providerMetadata)) !== 0)
    throw new AppError("UPSTREAM_UNAVAILABLE");
  return { text, model: result.response.modelId };
}

export function inspectPromptAnswer(
  prompt: string,
  text: string,
  brand: string,
  domain: string,
) {
  // A URL in model output is evidence of a link, never proof the model visited it.
  const domains = new Set<string>();
  for (const match of text.matchAll(/https?:\/\/[^\s<>"'()[\]]+/giu)) {
    const host = safeHostname(match[0].replace(/[,.!?;:]+$/, ""));
    if (host && isValidDomainHost(host)) domains.add(host);
  }
  return {
    branded: aiPromptIsBranded(prompt, { name: brand, domain }),
    mentioned: aiMentionSpans(text, [brand, domain]).length > 0,
    linked: [...domains].some((host) => ownedAiDomain(host, domain)),
    domains: [...domains],
  };
}
