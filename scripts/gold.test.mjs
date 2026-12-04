import assert from "node:assert/strict";
import { test } from "node:test";
import { latestGoldQuote } from "../lib/gold.ts";

test("daily valuation uses only a dated 22K INR/gram quote and tolerates outages", async (t) => {
  const row = {
    instrument_id: "XAU.22K.INR.G",
    date: "2030-01-01",
    value: 100,
    source: "ibja",
  };
  const feed = {
    unit: { currency: "INR", quantity: "gram" },
    observations: [{ ...row, instrument_id: "XAU.24K.INR.G", value: 200 }, row],
  };
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json(feed)
  );
  assert.deepEqual(await latestGoldQuote("2030-01-01"), {
    price: 100,
    date: row.date,
  });
  await latestGoldQuote("2030-01-01");
  assert.equal(fetch.mock.callCount(), 1);
  row.filled_from = "2029-12-31";
  assert.deepEqual(await latestGoldQuote("2030-01-02"), {
    price: 100,
    date: "2029-12-31",
  });
  feed.unit.currency = "USD";
  assert.equal(await latestGoldQuote("2030-01-03"), null);
  fetch.mock.mockImplementation(async () => {
    throw new Error("Offline");
  });
  assert.equal(await latestGoldQuote("2030-01-04"), null);
});
