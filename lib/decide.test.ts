// Each test here is a way someone got, or could get, a KEEP that should not have been one. Any doubt must be ASK.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHARTS } from "./charts.ts";
import { decodeStamp } from "./decode.ts";
import { decide, type Facts } from "./decide.ts";
import { pickStamp } from "./stamp.ts";

const chart = CHARTS[0];
const TODAY = "2026-12-24";
const row = (id: string) => chart.rows.find((r) => r.id === id)!;
const run = (stamp: string, food: string, facts: Partial<Facts> = {}, today = TODAY) => decide(decodeStamp(stamp, today), row(food), chart, today, { look: null, recall: { state: "not done" }, ...facts });
const match: Facts["recall"] = { state: "match", total: 2, firm: "ByHeart, INC.", reported: "2025-12-17", status: "Ongoing", reason: "Clostridium botulinum" };
const none: Facts["recall"] = { state: "none", feedDate: "2026-12-23", open: [] };

// 1. recalls
test("a recall match turns every call into ASK, with the recall as the reason", () => {
  const v = run("USE BY 12/01/2027", "baby", { recall: match });
  assert.equal(v.call, "ASK");
  assert.match(v.why, /recall/i);
  assert.match(v.why, /ByHeart/);
  for (const [s, f] of [["BEST BY 12/22/2026", "dry-staples"], ["4193", "can-low-acid"], ["USE BY 11/30/2026", "yogurt"]]) assert.equal(run(s, f, { recall: match, look: "no" }).call, "ASK", s);
});
test("baby food waits for the recall check before it can be KEEP", () => {
  assert.deepEqual([run("USE BY 12/01/2027", "baby").call, run("USE BY 12/01/2027", "baby").first], [null, "recall"]);
  assert.equal(run("USE BY 12/01/2027", "baby", { recall: { state: "failed" } }).call, "ASK");
  assert.equal(run("USE BY 12/01/2027", "baby", { recall: none }).call, "KEEP");
  assert.equal(run("USE BY 12/01/2025", "baby").call, "TOSS");
});
test("a misspelled brand cannot clear baby food while other baby food recalls are open", () => {
  const typo: Facts["recall"] = { state: "none", feedDate: "2026-12-23", open: ["ByHeart Whole Nutrition Infant Formula"] };
  const v = run("USE BY 12/01/2027", "baby", { recall: typo });
  assert.deepEqual([v.call, v.first], [null, "look"]);
  assert.equal(run("USE BY 12/01/2027", "baby", { recall: typo, look: "yes" }).call, "ASK");
  assert.equal(run("USE BY 12/01/2027", "baby", { recall: typo, look: "no" }).call, "KEEP");
});
test("the verdict says when recalls were not checked or the check failed", () => {
  assert.match(run("BEST BY 12/22/2027", "boxed").recallNote, /not checked/i);
  assert.match(run("BEST BY 12/22/2027", "boxed", { recall: { state: "failed" } }).recallNote, /failed/i);
  assert.match(run("BEST BY 12/22/2027", "boxed", { recall: none }).recallNote, /does not clear/i);
  assert.match(run("BEST BY 12/22/2027", "can-low-acid", { recall: none }).recallNote, /USDA/); // meat recalls are not FDA data
});

// 3. the decade
test("a pack code is never KEEP before someone looks at the can", () => {
  for (const s of ["4193", "24193", "24 193", "4193 23:16"]) {
    const v = run(s, "can-low-acid");
    assert.deepEqual([v.call, v.first], [null, "look"], s);
    assert.equal(v.look!.olderYear, 2014, s);
    assert.equal(run(s, "can-low-acid", { look: "no" }).call, "KEEP", s);
    assert.equal(run(s, "can-low-acid", { look: "yes" }).call, "ASK", s);
  }
});
test("KEEP on a pack code still carries the older can", () => {
  assert.match(run("4193", "can-low-acid", { look: "no" }).caveat, /2014/);
});
test("a printed pack date with a full year needs no look", () => {
  assert.equal(run("PACKED ON 10/22/2026", "can-low-acid").call, "KEEP");
});

// 4. another maker's order
test("a known other order that changes the answer is asked about by brand", () => {
  const v = run("4193", "can-low-acid");
  assert.deepEqual(v.look!.brands, ["Bush's"]);
  assert.match(v.caveat, /Bush's/);
  assert.match(run("4193", "can-low-acid", { look: "yes" }).why, /Bush's/);
  // 4324 has no month, day, year reading, so no brand is named
  assert.deepEqual(run("4324", "can-low-acid").look!.brands, []);
  assert.deepEqual(run("6103", "can-low-acid").look!.brands, ["Bush's"]); // June 10, 2023, past 3 years
});

// 5. year first with slashes
test("a slash date with a 2 digit year could be year first", () => {
  assert.deepEqual(decodeStamp("USE BY 25/01/27", TODAY).candidates.map((c) => c.iso), ["2025-01-27", "2027-01-25"]);
  assert.equal(run("USE BY 25/01/27", "baby", { recall: none }).call, "ASK");
  assert.equal(run("USE BY 25-01-27", "baby", { recall: none }).call, "ASK");
  assert.equal(run("USE BY 250127", "baby", { recall: none }).call, "ASK");
});
test("8 digits could be day first", () => {
  assert.equal(run("USE BY 05012027", "baby", { recall: none }, "2027-01-20").call, "ASK");
});

// 6 and 8. what the PDF says about use by and expiration dates
test("a use by or expiration date on shelf food gets the chart limit", () => {
  for (const s of ["EXP 12/23/2026", "USE BY 12/23/2026", "EXPIRES 12/23/2026"]) assert.equal(run(s, "can-low-acid").call, "KEEP", s);
  assert.equal(run("EXP 12/23/2022", "can-low-acid").call, "TOSS");
  assert.equal(run("USE BY 11/30/2026", "yogurt").call, "TOSS"); // past the chart's 2 weeks too
});
test("our own rules, named as ours", () => {
  const cold = run("USE BY 12/20/2026", "yogurt"); // inside the chart's 2 weeks, but the PDF only calls use by a quality date on shelf food
  assert.deepEqual([cold.call, cold.rule], ["ASK", "ours"]);
  const after = run("DO NOT USE AFTER 12/23/2026", "can-low-acid");
  assert.deepEqual([after.call, after.rule], ["ASK", "ours"]);
});
test("baby food past its date is TOSS whatever the words", () => {
  for (const w of ["USE BY", "BEST BY", "EXP", "SELL BY", ""]) assert.equal(run(`${w} 12/23/2026`.trim(), "baby", { recall: none }).call, "TOSS", w);
});
test("meat past its date is ASK, because the PDF needs it frozen by then", () => {
  const v = run("USE BY 12/20/2026", "frozen-meat");
  assert.equal(v.call, "ASK");
  assert.match(v.why, /frozen on or before/i);
  assert.equal(run("USE BY 09/20/2026", "frozen-meat").call, "TOSS");
  const ahead = run("USE BY 12/30/2026", "frozen-meat");
  assert.equal(ahead.call, "KEEP");
  assert.match(ahead.caveat, /frozen/i);
});

// found while trying to break it
test("a short date that is over ten years old in another order is not KEEP before someone looks", () => {
  // 24/01/12 is January 12, 2024 year first, and January 24, 2012 day first
  for (const s of ["BEST BY 24/01/12", "BEST BY 12/01/24", "EXP 240112", "BEST BY 24 JAN 12"]) {
    const v = run(s, "can-low-acid");
    assert.deepEqual([v.call, v.first], [null, "look"], s);
    assert.match(v.older, /2012/, s);
    assert.equal(run(s, "can-low-acid", { look: "yes" }).call, "ASK", s);
  }
  assert.equal(run("BEST BY 12/22/2026", "can-low-acid").call, "KEEP");
  assert.equal(run("BEST BY 03/15/27", "can-low-acid").call, "KEEP");
});
test("a printed date over ten years old is TOSS, not a shrug", () => {
  assert.equal(run("BEST BY 12/22/2012", "can-low-acid").call, "TOSS");
});
test("bare 6 or 8 digits with no words may be a lot number", () => {
  // digits that fit no recent date
  for (const s of ["123157", "20471231", "520893"]) {
    assert.equal(run(s, "can-low-acid").call, "ASK", s);
    assert.match(run(s, "can-low-acid").why, /lot number/);
    assert.deepEqual(decodeStamp(s, TODAY).candidates, [], s);
  }
  // digits that do fit one still wait for a look at the pack
  for (const s of ["123127", "20271231"]) assert.deepEqual([run(s, "can-low-acid").call, run(s, "can-low-acid").first], [null, "look"], s);
});
test("digits that may be a lot number are KEEP only after someone looks, and the reason says so", () => {
  for (const s of ["061525", "061525-50029", "20250615", "L25127", "LOT 25127", "LOT 061525", "B25127C1", "T061525C"]) {
    const v = run(s, "can-low-acid");
    assert.deepEqual([v.call, v.first], [null, "look"], s);
    assert.equal(run(s, "can-low-acid", { look: "yes" }).call, "ASK", s);
  }
  assert.match(run("061525", "can-low-acid", { look: "no" }).caveat, /lot number/);
  assert.match(run("5193KT70", "can-low-acid", { look: "no" }).caveat, /2015 can has the same code/);
});
test("a date further ahead than the food is ever dated is ASK", () => {
  assert.equal(run("BEST BY 12/22/2035", "can-low-acid").call, "ASK");
  assert.equal(run("BEST BY 01/13/2029", "milk").call, "ASK");
  assert.equal(run("BEST BY 01/13/2027", "milk").call, "KEEP");
});
test("a phone with the wrong date gets no verdict", () => {
  assert.equal(run("BEST BY 12/22/2023", "boxed", {}, "2024-01-05").call, "ASK");
});
test("a lot code is not used when a date on the same pack could not be read", () => {
  for (const lines of [["BEST BY MAR 24", "5193"], ["MAR 24", "5193"], ["03/24", "5193"], ["BEST BY 03/24", "5193"]]) {
    assert.equal(decodeStamp(pickStamp(lines, TODAY), TODAY).candidates.length, 0, lines.join(" / "));
  }
  // a bare code is weak evidence, so any other line with digits in it stops it. If a date comes out, it is the printed one, not the code
  for (const lines of [["B.B. 15MAR19", "5193"], ["BB031519", "5193"], ["2019 03 15", "5193"], ["031519", "5193"], ["FRESH UNTIL MAR", "15", "5193"], ["L7338B2", "5193"]]) {
    const dates = decodeStamp(pickStamp(lines, TODAY), TODAY).candidates.map((c) => c.iso);
    assert.ok(dates.every((d) => d === "2019-03-15"), `${lines.join(" / ")} gave ${dates}`);
  }
  // a full date is stopped by anything that could be another date
  for (const lines of [["BB031519", "12/22/2027"], ["2019 03 15", "12/22/2027"], ["031519", "12/22/2027"], ["B.B. 15MAR19", "12/22/2027"]]) {
    const dates = decodeStamp(pickStamp(lines, TODAY), TODAY).candidates.map((c) => c.iso);
    assert.ok(dates.every((d) => d === "2019-03-15"), `${lines.join(" / ")} gave ${dates}`);
  }
  // but not by a clock time or a lot code that cannot be one
  assert.equal(pickStamp(["5193", "10:22"], TODAY), "5193");
  assert.equal(pickStamp(["12/22/2027", "40668661B1", "11:02"], TODAY), "12/22/2027");
  assert.equal(pickStamp(["BEST BY 12/22/2027", "L7338B2 10:22"], TODAY), "BEST BY 12/22/2027");
  // a label with no digits under the date is not a second date
  assert.equal(pickStamp(["27-06-21", "BEST BEFORE (DD/MM/YY)"], "2021-06-17"), "27-06-21");
});
