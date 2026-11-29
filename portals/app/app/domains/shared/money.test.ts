import { test } from "node:test";
import assert from "node:assert/strict";


test("currency totals keep cents exact without converting currencies", async () => {
  const { totalsByCurrency } = await import("./money");
  assert.deepEqual(totalsByCurrency([{ amount: 0.1, currency: "CNY" }, { amount: 0.2, currency: "CNY" }, { amount: 2, currency: "USD" }]), [{ amount: 0.3, currency: "CNY" }, { amount: 2, currency: "USD" }]);
});
