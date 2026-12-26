// A plain date among other text on the pack: plant numbers, lots, clock times, two languages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeStamp } from "./decode.ts";
import { pickStamp } from "./stamp.ts";

const TODAY = "2026-12-24";
const dates = (s: string) => decodeStamp(s, TODAY).candidates.map((c) => c.iso);

test("a printed date is found beside plant numbers, lots and clock times", () => {
  assert.deepEqual(dates("BEST BY 03/27/2027 L2 14:33 PLANT 7"), ["2027-03-27"]);
  assert.deepEqual(dates("BEST BY 03/27/27 LOT 25127"), ["2027-03-27"]);
  assert.deepEqual(dates("16 OCT 2026 51-4114"), ["2026-10-16"]); // a dairy plant number
  assert.deepEqual(dates("EXP03/27/27"), ["2027-03-27"]);
  assert.deepEqual(dates("BEST BY OCT1927 EHC3"), ["2027-10-19"]);
  assert.deepEqual(dates("BEST BY JUL 2027 L5"), ["2027-07-31"]);
  const both = decodeStamp("MFG: 2025 MAR16 EXP: 2027 MAR 16", TODAY);
  assert.deepEqual([both.kind, both.candidates[0].iso], ["use_by", "2027-03-16"]);
});

test("Canada's two letter months", () => {
  assert.deepEqual(dates("BEST BEFORE 2027 MA 12"), ["2027-05-12"]);
  assert.deepEqual(dates("BB/MA 2027 JN 03"), ["2027-06-03"]);
  assert.deepEqual(dates("BEST BEFORE 27 AL 12"), ["2027-04-12"]); // 2012 is kept apart as an old reading
});

test("a second thing that could be a date stops it", () => {
  for (const s of ["BEST BY 3-19 12/22/2027", "BEST BY MAR 19 25 193", "12/22/2027 03 15 19", "BEST BY 12/22/2027 USE BY 01/30/2027", "03/19 12/22/2027", "12/22/2027 031519", "BEST BY MAR 19 5193", "12/22/2027 MAR 19"]) assert.deepEqual(dates(s), [], s);
  assert.equal(pickStamp(["BEST BY 03/27/2027 L2", "4193"], TODAY), "BEST BY 03/27/2027 L2");
});

test("codes and lot numbers with letters or words around them still give no date", () => {
  // Rules for these were tried twice on fresh codes and gave too many wrong dates. See docs/PROOF.md, December 26.
  for (const s of ["LOT 25127", "B25127", "LOT 4193", "061526", "LOT 061526", "20260615", "4193KT70", "K5069C1", "T061526C", "BATCH 26127"]) assert.deepEqual(dates(s), [], s);
  assert.deepEqual(dates("LOT 03/27/2026"), ["2026-03-27"]);
});
