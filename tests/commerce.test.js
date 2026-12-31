import test from "node:test";
import assert from "node:assert/strict";
import { checkedPrice, cost, items, owns } from "../server/commerce.js";

test("all catalog item types have independent purchase entitlements", () => {
  for (const [kind, [field]] of Object.entries(items)) {
    const item = { _id: kind + "-1" };
    assert.equal(owns({ [field]: [item._id] }, kind, item), true);
    assert.equal(owns({}, kind, item), false);
    assert.equal(owns({}, "unknown", item), false);
    assert.equal(cost(kind, item), 0);
    assert.equal(cost(kind, { ...item, price: 49 }), 49);
  }
});

test("free legacy quizzes remain free and prices keep paise precision", () => {
  assert.equal(cost("quizzes", { price: 99, isPaid: false }), 0);
  assert.equal(checkedPrice(0), 0);
  assert.equal(checkedPrice(12.5), 12.5);
  assert.throws(() => checkedPrice(0.5));
  assert.throws(() => checkedPrice(500001));
});
