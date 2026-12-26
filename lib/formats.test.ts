// Makers' own formats, and what must never come out of them. The examples are the ones printed in the source linked in lib/formats.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeStamp } from "./decode.ts";
import { FORMATS } from "./formats.ts";
import { pickStamp } from "./stamp.ts";

const TODAY = "2026-12-24";
const dates = (s: string, today = TODAY) => decodeStamp(s, today).candidates.map((c) => c.iso);

test("every format reads its own example, on the day its source was published", () => {
  const says: Record<string, [string, string]> = {
    five: ["2025-05-31", "2025-05-07"], four: ["2014-02-05", "2013-09-26"], letter: ["2025-05-14", "2025-03-10"], six: ["2023-07-05", "2022-03-01"], eight: ["2024-04-17", "2023-11-14"],
    month: ["2017-10-11", "2017-08-07"], mills: ["2000-12-31", "1998-07-08"], batch: ["2012-12-31", "2010-07-01"], spaced: ["2015-08-05", "2014-06-04"],
  };
  for (const f of FORMATS) {
    const [asOf, truth] = says[f.id];
    assert.ok(dates(f.example, asOf).includes(truth), `${f.id}: ${f.example} gave ${dates(f.example, asOf)}`);
    assert.match(f.url, /^https:/);
  }
});

test("a code that two makers read two ways gives both dates", () => {
  assert.deepEqual(dates("C2211", "2012-12-31"), ["2011-03-22", "2012-07-29"]); // March 22, 2011 on Vietti cans, day 211 of 2012 elsewhere
  assert.deepEqual(dates("11002A", "2012-08-29"), ["2011-01-02", "2012-04-09"]);
  assert.deepEqual(dates("S02050", "2001-12-31"), ["2000-02-05"]);
  assert.deepEqual(dates("B18126"), ["2018-05-06", "2026-06-30"]);
});

test("lot numbers from recall notices that hold no date give none", () => {
  for (const [s, asOf] of [["041907", "2019-11-13"], ["181121U", "2024-07-03"], ["520893", "2018-08-08"], ["0058800", "2019-10-23"], ["F031561", "2020-11-25"], ["G11602", "2024-07-10"], ["42049", "2023-08-02"], ["1985507", "2018-01-10"], ["1001686863", "2021-04-21"], ["429-13385", "2016-02-24"], ["LOT 4391", "2015-05-06"]]) assert.deepEqual(dates(s, asOf), [], s);
});

test("nothing from a code is in the future or over ten years old", () => {
  assert.deepEqual(dates("B27127"), []);
  assert.deepEqual(dates("B14127"), []);
  assert.deepEqual(dates("123127"), []);
  // a month name with a date still ahead can only be a date to use it by
  const coke = decodeStamp("OCT1927EHC3", TODAY);
  assert.deepEqual([coke.kind, coke.candidates[0].iso], ["unlabelled", "2027-10-19"]);
});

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
