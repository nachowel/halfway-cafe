import test from "node:test";
import assert from "node:assert/strict";

import { nextMenuItemOrder, readMenuItemOrder } from "./menu-item-order.ts";

test("a new product goes after the last one of its category", () => {
  assert.equal(nextMenuItemOrder(12), 13);
  assert.equal(nextMenuItemOrder(0), 1);
  assert.equal(nextMenuItemOrder(null), 1);
  assert.equal(nextMenuItemOrder(undefined), 1);
  assert.deepEqual(readMenuItemOrder(" ", null), { kind: "last" });
  assert.deepEqual(readMenuItemOrder("3", null), { kind: "set", order: 3 });
});

test("editing a product keeps its order unless the number is changed", () => {
  assert.deepEqual(readMenuItemOrder("4", "4"), { kind: "unchanged" });
  assert.deepEqual(readMenuItemOrder("0", "0"), { kind: "unchanged" });
  assert.deepEqual(readMenuItemOrder("", ""), { kind: "unchanged" });
  assert.deepEqual(readMenuItemOrder("0", "4"), { kind: "set", order: 0 });
});

test("an order that is not a whole number is refused", () => {
  for (const value of ["-1", "1.5", "1e3", "abc", "1234567"]) {
    assert.deepEqual(readMenuItemOrder(value, null), { kind: "invalid" });
  }
  assert.deepEqual(readMenuItemOrder("", "4"), { kind: "invalid" });
});
