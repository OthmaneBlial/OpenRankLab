import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireProjectContext } from "@/serverFunctions/middleware";
import {
  promptExplorerInputSchema,
  PROMPT_EXPLORER_MAX_BRAND_LENGTH,
} from "@/types/schemas/ai-search";
import { AppError } from "@/server/lib/errors";
import {
  freePromptAnswer,
  inspectPromptAnswer,
} from "@/server/features/ai-search/services/freePrompts";

export const checkFreePrompt = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(
    promptExplorerInputSchema.pick({ projectId: true, prompt: true }).extend({
      brand: z.string().trim().min(2).max(PROMPT_EXPLORER_MAX_BRAND_LENGTH),
      pasted: z.string().trim().min(1).max(16000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const request = getRequest();
    const url = new URL(request.url);
    const domain = context.project.domain;
    if (
      !import.meta.env.OPENSEO_FREE_PROMPTS ||
      !domain ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      request.headers.get("origin") !== url.origin
    )
      throw new AppError("FORBIDDEN");
    // Match the brand only after the answer. Never feed it into a neutral question.
    const { prompt, brand } = data;
    const { text, model } = data.pasted
      ? { text: data.pasted, model: null }
      : await freePromptAnswer(prompt);
    return {
      prompt,
      brand,
      domain,
      text,
      model,
      ...inspectPromptAnswer(prompt, text, brand, domain),
    };
  });
