import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, parseReply, ReaderFailed } from "./reader.ts";

const r = (stamp: string, food = "canned corn") => ({ stamp, food });

test("two matching reads agree and give the stamp", () => {
  const d = compare(r("4193"), r("4193"));
  assert.equal(d.agreed, true);
  assert.equal(d.stamp, "4193");
  assert.equal(d.food, "canned corn");
});

test("case and spacing do not count", () => {
  const d = compare(r("Best By  12/22/2026"), r("BEST BY 12/22/2026 "));
  assert.equal(d.agreed, true);
  assert.equal(d.stamp, "Best By  12/22/2026");
});

test("one different character is a disagreement and gives no stamp", () => {
  const d = compare(r("4193"), r("4198"));
  assert.equal(d.agreed, false);
  assert.equal(d.stamp, null);
  assert.equal(d.food, null);
  assert.equal(d.reads.length, 2);
});

test("two UNREADABLE reads do not count as agreed", () => {
  assert.equal(compare(r("UNREADABLE"), r("unreadable")).agreed, false);
});

test("two empty reads do not count as agreed", () => {
  assert.equal(compare(r(""), r(" ")).agreed, false);
});

test("a reply without stamp text is a failure, not an empty read", () => {
  assert.throws(() => parseReply("sorry"), ReaderFailed);
  assert.throws(() => parseReply('{"food":"soup"}'), ReaderFailed);
  assert.throws(() => parseReply("null"), ReaderFailed);
  assert.deepEqual(parseReply('{"stamp":"4193"}'), { stamp: "4193", food: "" });
});
