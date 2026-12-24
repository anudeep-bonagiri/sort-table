import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeStamp } from "./decode.ts";
import { addLimit, judge, type ChartRow } from "./verdict.ts";
import { CHARTS } from "./charts.ts";

const TODAY = "2026-12-23";
const chart = CHARTS[0];
const row = (id: string): ChartRow => chart.rows.find((r) => r.id === id)!;
const call = (stamp: string, rowId: string, today = TODAY) => judge(decodeStamp(stamp, today), row(rowId), today);

test("every chart line is well formed", () => {
  for (const c of CHARTS) {
    assert.match(c.url, /^https:\/\//);
    assert.equal(new Set(c.rows.map((r) => r.id)).size, c.rows.length);
    for (const r of c.rows) {
      if (r.rule === "limit") assert.ok(r.limit && r.limit.amount > 0, r.id);
      else assert.equal(r.limit, undefined, r.id);
    }
  }
});

test("adding a limit", () => {
  assert.equal(addLimit("2024-07-11", 3, "year"), "2027-07-11");
  assert.equal(addLimit("2024-02-29", 1, "year"), "2025-02-28");
  assert.equal(addLimit("2024-08-31", 18, "month"), "2026-02-28");
  assert.equal(addLimit("2026-12-31", 2, "month"), "2027-02-28");
  assert.equal(addLimit("2026-12-22", 1, "week"), "2026-12-29");
  assert.equal(addLimit("2026-12-30", 3, "day"), "2027-01-02");
});

test("the demo can: 4193, low-acid can, Arkansas chart is KEEP", () => {
  const v = call("4193", "can-low-acid");
  assert.equal(v.call, "KEEP");
  assert.equal(v.date, "2024-07-11");
  assert.equal(v.keepThrough, "2027-07-11");
  assert.equal(v.pastPrintedKept, false); // a pack code is not a printed date
});

test("the same can under a shorter chart line is CHECK, not TOSS", () => {
  const v = call("4193", "can-high-acid"); // 18 months from pack date ended Jan 11, 2026
  assert.equal(v.call, "CHECK");
});

test("macaroni one day past best by is KEEP and counts in the tally", () => {
  const v = call("BEST BY 12/22/2026", "dry-staples");
  assert.equal(v.call, "KEEP");
  assert.equal(v.pastPrintedKept, true);
  assert.equal(v.keepThrough, "2028-12-22");
});

test("not past the date is KEEP and does not count in the tally", () => {
  const v = call("BEST BY 12/23/2026", "dry-staples");
  assert.equal(v.call, "KEEP");
  assert.equal(v.pastPrintedKept, false);
});

test("the last day of the limit is KEEP, the day after is TOSS", () => {
  assert.equal(call("BEST BY 12/23/2024", "dry-staples").call, "KEEP");
  assert.equal(call("BEST BY 12/22/2024", "dry-staples").call, "TOSS");
});

test("use by on shelf food follows the chart, use by on cold food goes to the lead", () => {
  assert.equal(call("USE BY 12/22/2026", "can-low-acid").call, "KEEP");
  assert.equal(call("USE BY 12/22/2022", "can-low-acid").call, "TOSS");
  assert.equal(call("USE BY 12/20/2026", "yogurt").call, "ASK");
  assert.equal(call("USE BY 12/20/2026", "baby").call, "TOSS");
});

test("baby food is never extended", () => {
  assert.equal(call("BEST BY 12/22/2026", "baby").call, "TOSS");
  assert.equal(call("BEST BY 12/24/2026", "baby").call, "KEEP");
  assert.equal(call("4193", "baby").call, "ASK");
});

test("inspect lines give CHECK with the chart words", () => {
  const v = call("BEST BY 12/20/2026", "produce-cut");
  assert.equal(v.call, "CHECK");
  assert.match(v.why, /moldy/);
});

test("unknown stamp is ASK", () => {
  assert.equal(call("A70319R 23:16", "can-low-acid").call, "ASK");
  assert.equal(call("UNREADABLE", "can-low-acid").call, "ASK");
});

test("two meanings with different answers is ASK", () => {
  // 1234: packed Aug 22, 2021 (past 3 years) or May 2, 2024 (inside 3 years)
  assert.equal(call("1234", "can-low-acid").call, "ASK");
});

test("two meanings with the same answer uses the oldest", () => {
  const v = call("BEST BY 03/04/2026", "dry-staples");
  assert.equal(v.call, "KEEP");
  assert.equal(v.date, "2026-03-04");
});
