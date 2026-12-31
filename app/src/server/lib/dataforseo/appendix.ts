import { z } from "zod";
import { dataforseoPost } from "@/server/lib/dataforseo/core";
import {
  assertOk,
  buildTaskBilling,
  type DataforseoApiResponse,
} from "@/server/lib/dataforseo/envelope";

const gotoConversionsSchema = z.array(
  z.object({ goto: z.string(), url: z.string().url().nullish() }),
);

/** DataForSEO's limit for one goto_url_converter request. */
export const MAX_GOTO_URLS_PER_REQUEST = 100;

/**
 * The real page behind each google.com/goto URL, keyed by that URL. A URL
 * DataForSEO couldn't resolve is left out. POST /v3/appendix/goto_url_converter
 * is billed per request, whatever the number of URLs.
 */
export async function resolveGotoUrls(input: {
  gotoUrls: string[];
}): Promise<DataforseoApiResponse<Map<string, string>>> {
  const task = assertOk(
    await dataforseoPost("/v3/appendix/goto_url_converter", [
      { goto_urls: input.gotoUrls },
    ]),
  );
  return {
    data: new Map(
      gotoConversionsSchema
        .parse(task.result ?? [])
        .flatMap(({ goto, url }) => (url ? [[goto, url] as const] : [])),
    ),
    billing: buildTaskBilling(task),
  };
}
