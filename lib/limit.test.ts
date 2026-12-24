import test from "node:test";
import assert from "node:assert/strict";
import { makeLimiter } from "./limit.ts";

test("stops one visitor at the limit, not the next one, and opens again later", () => {
  const allow = makeLimiter(2, 1000);
  assert.deepEqual([allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 2), allow("a", 1500)], [true, true, false, true, true]);
});
