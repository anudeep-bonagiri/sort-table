import { test } from "node:test";
import assert from "node:assert/strict";
import { CHARTS } from "./charts.ts";
import { compare, parseReply, prompt, ReaderFailed, type Read } from "./reader.ts";
import { pickStamp } from "./stamp.ts";

const TODAY = "2026-12-24";
const r = (stamp: string, row: string | null = "can-low-acid", food = "canned corn"): Read => ({ lines: [stamp], stamp: pickStamp([stamp], TODAY), food, row });
const parse = (t: string) => parseReply(t, CHARTS[0], TODAY);

test("two matching looks agree and give the stamp and the chart line", () => {
  const d = compare(r("4193"), r("4193"), TODAY);
  assert.equal(d.agreed, true);
  assert.equal(d.stamp, "4193");
  assert.equal(d.food, "canned corn");
  assert.equal(d.row, "can-low-acid");
});

test("case, spacing, colons and a clock time do not count", () => {
  assert.equal(compare(r("Best By  12/22/2026"), r("BEST BY 12/22/2026 "), TODAY).agreed, true);
  assert.equal(compare(r("BEST BY: 12/22/2026"), r("BEST BY 12/22/2026 07:42"), TODAY).agreed, true);
});

test("one different character is a disagreement and gives no stamp", () => {
  const d = compare(r("4193"), r("4198"), TODAY);
  assert.equal(d.agreed, false);
  assert.equal(d.stamp, null);
  assert.equal(d.food, null);
  assert.equal(d.row, null);
  assert.equal(d.reads.length, 2);
});

test("a look that missed the words BEST BY still agrees on the date, and the words are kept", () => {
  // a date with no words is handled like a best by date, so both looks lead to the same answer
  for (const d of [compare(r("BEST BY 12/22/2026"), r("12/22/2026"), TODAY), compare(r("12/22/2026"), r("BEST BY 12/22/2026"), TODAY)]) assert.deepEqual([d.agreed, d.stamp], [true, "BEST BY 12/22/2026"]);
  // any other words change the rules, so those are a disagreement
  for (const s of ["USE BY 12/22/2026", "SELL BY 12/22/2026", "PACKED 12/22/2026"]) assert.equal(compare(r(s), r("12/22/2026"), TODAY).agreed, false, s);
});

test("a hidden character, an unreadable stamp or an empty one never agrees", () => {
  for (const s of ["UNREADABLE", "", "4?93"]) assert.equal(compare(r(s), r(s), TODAY).agreed, false, s);
});

test("the stamp can agree while the chart line does not", () => {
  const d = compare(r("4193", "can-low-acid"), r("4193", "can-high-acid"), TODAY);
  assert.equal(d.agreed, true);
  assert.equal(d.row, null);
});

test("a reply in the wrong form is a failure, not an empty read", () => {
  for (const t of ["sorry", '{"food":"soup"}', "null", '{"lines":"4193"}', '{"lines":[4193]}']) assert.throws(() => parse(t), ReaderFailed, t);
  assert.equal(parse('{"lines":["4193"],"food":"","row":"not_shown"}').row, null);
  assert.equal(parse('{"lines":["4193"],"food":"soup","row":"made-up-line"}').row, null);
  assert.equal(parse('{"lines":[],"food":"","row":"not_shown"}').stamp, "UNREADABLE");
});

test("the model is given every chart line to choose from", () => {
  for (const row of CHARTS[0].rows) assert.ok(prompt(CHARTS[0]).includes(`${row.id}: `), row.id);
});
