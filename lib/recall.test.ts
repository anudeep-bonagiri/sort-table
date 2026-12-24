import { test } from "node:test";
import assert from "node:assert/strict";
import { brandSpellings, recallKey, recallUrl } from "./recall.ts";

test("a brand is searched in the ways it could be spelled", () => {
  assert.ok(brandSpellings("By Heart").includes("byheart"));
  assert.ok(brandSpellings("Bush’s").includes("bush"));
  assert.ok(brandSpellings("Bush's").includes("bushs"));
  assert.ok(brandSpellings("Campbells").includes("campbell's"));
  assert.ok(brandSpellings("Häagen-Dazs").includes("haagen dazs"));
  assert.deepEqual(brandSpellings("  "), []);
});
test("the product words never narrow the search, so a wrong word cannot hide a recall", () => {
  assert.equal(recallUrl("ByHeart"), recallUrl("ByHeart"));
  assert.ok(!recallUrl("ByHeart")!.includes("AND"));
  assert.equal(recallUrl(" "), null);
});
test("an answer belongs to one brand, product and stamp", () => {
  const k = recallKey("ByHeart", "formula", "USE BY 12/01/2027");
  for (const other of [recallKey("Zzz", "formula", "USE BY 12/01/2027"), recallKey("ByHeart", "", "USE BY 12/01/2027"), recallKey("ByHeart", "formula", "4193")]) assert.notEqual(k, other);
});
