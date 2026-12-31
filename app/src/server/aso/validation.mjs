import { z } from "zod";

export const store = z
  .enum(["android", "ios"])
  .describe("android = Google Play, ios = App Store");
export const country = z
  .string()
  .regex(/^[A-Za-z]{2}$/)
  .toLowerCase()
  .default("us");
export const lang = z
  .string()
  .regex(/^[a-z]{2,3}(?:-[a-zA-Z]{2,4})?$/)
  .optional();
export const appId = z
  .string()
  .max(255)
  .regex(/^(?:[1-9]\d{0,14}|[a-zA-Z]\w*(?:\.[a-zA-Z]\w*)+)$/)
  .describe("Google Play package or numeric App Store ID");
export const term = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((t) => !/[\p{Cc}]/u.test(t));
export const trackedId = z.coerce.number().int().positive();
export const developer = z.string().trim().min(1).max(180);

export function checkId(platform, id) {
  if ((platform === "ios") !== /^\d+$/.test(id)) throw new Error("Wrong store");
}
export function safeError(error) {
  if (error instanceof z.ZodError || error?.message === "Wrong store")
    return [400, "Check the app ID, store, country and keywords."];
  if (error?.message === "Chart unavailable")
    return [
      422,
      "Apple does not currently list this chart in the selected market. Try Free or Paid.",
    ];
  if (/not found|\(404\)/i.test(error?.message))
    return [404, "App not found. Check the listing ID and country."];
  if (/\((429|503)\)/.test(error?.message))
    return [429, "The store is limiting requests. Retry in a minute."];
  return [
    502,
    "The store did not return usable data. Check the country or try again later.",
  ];
}
