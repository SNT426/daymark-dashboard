import { z } from "zod";
import { dateKey } from "./model.ts";

export const goldFeed = "https://snapdata.dev/api/v1/gold/in/latest.json";
const observation = z.object({
  instrument_id: z.literal("XAU.22K.INR.G"),
  value: z.number().positive().max(Number.MAX_SAFE_INTEGER),
  date: z.iso.date(),
  filled_from: z.iso.date().nullish(),
  source: z.literal("ibja"),
});
export type GoldQuote = { price: number; date: string };
let cached:
  | { until: number; date: string; request: Promise<GoldQuote | null> }
  | undefined;

export function latestGoldQuote(today = dateKey()): Promise<GoldQuote | null> {
  if (cached && cached.date === today && cached.until > Date.now())
    return cached.request;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  const request = fetch(goldFeed, {
    signal: controller.signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  })
    .then(async (response) => {
      if (!response.ok) return null;
      const payload = await response.json();
      if (payload.unit?.currency !== "INR" || payload.unit?.quantity !== "gram")
        return null;
      for (const row of payload.observations ?? []) {
        const result = observation.safeParse(row);
        if (result.success) {
          const date = result.data.filled_from ?? result.data.date;
          if (date <= today) return { date, price: result.data.value };
        }
      }
      return null;
    })
    .catch(() => null)
    .finally(() => clearTimeout(timeout));
  cached = { until: Date.now() + 15 * 60_000, date: today, request };
  return request;
}
