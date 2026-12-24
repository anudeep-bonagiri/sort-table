import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeStamp, fromDayOfYear, isLeap, resolveYearDigit } from "./decode.ts";

const TODAY = "2026-12-23";
const dates = (s: string, today = TODAY) => decodeStamp(s, today).candidates.map((c) => c.iso);

test("leap years", () => {
  assert.equal(isLeap(2024), true);
  assert.equal(isLeap(2026), false);
  assert.equal(isLeap(2000), true);
  assert.equal(isLeap(2100), false);
});

test("day of year", () => {
  assert.equal(fromDayOfYear(2024, 193), "2024-07-11");
  assert.equal(fromDayOfYear(2023, 193), "2023-07-12");
  assert.equal(fromDayOfYear(2024, 60), "2024-02-29");
  assert.equal(fromDayOfYear(2023, 60), "2023-03-01");
  assert.equal(fromDayOfYear(2024, 1), "2024-01-01");
  assert.equal(fromDayOfYear(2024, 366), "2024-12-31");
  assert.equal(fromDayOfYear(2023, 365), "2023-12-31");
  assert.equal(fromDayOfYear(2023, 366), null);
  assert.equal(fromDayOfYear(2024, 0), null);
  assert.equal(fromDayOfYear(2024, 367), null);
});

test("the demo can: 4193 is July 11, 2024", () => {
  const d = decodeStamp("4193", TODAY);
  assert.equal(d.kind, "pack");
  assert.deepEqual(d.candidates.map((c) => c.iso), ["2024-07-11"]);
  assert.match(d.notes[0], /Year digit 4 read as 2024/);
});

test("year digit is the most recent year not in the future", () => {
  assert.equal(resolveYearDigit(6, 300, TODAY), 2026);
  assert.equal(resolveYearDigit(7, 300, TODAY), 2017);
  // day 364 of 2026 is Dec 30, which is after today, so that reading has no date
  assert.equal(resolveYearDigit(6, 364, TODAY), null);
  assert.equal(resolveYearDigit(6, 357, TODAY), 2026); // Dec 23, today
});

test("year digit rollover in January", () => {
  // On Jan 5, 2030 a code 9360 is from late 2029, and 0003 is from 2030
  assert.deepEqual(dates("9360", "2030-01-05"), ["2029-12-26"]);
  assert.deepEqual(dates("0003", "2030-01-05"), ["2030-01-03"]);
  // 0200 cannot be 2030 yet, and 2020 is the next match but outside the reading rule
  assert.deepEqual(dates("0200", "2030-01-05"), []);
});

test("day 366 only exists in a leap year", () => {
  assert.deepEqual(dates("4366"), ["2024-12-31"]);
  assert.deepEqual(dates("5366"), []); // 2025 has no day 366; no fallback to 2015
  assert.deepEqual(dates("24366"), ["2024-12-31"]);
  assert.deepEqual(dates("25366"), []);
});

test("5 digit codes", () => {
  assert.deepEqual(dates("24193"), ["2024-07-11"]);
  // 19324: year 19 day 324, or day 193 year 24. Both are real, so both come back.
  assert.deepEqual(dates("19324"), ["2019-11-20", "2024-07-11"]);
  assert.deepEqual(dates("19325"), ["2019-11-21", "2025-07-12"]);
  assert.deepEqual(dates("36024"), ["2024-12-25"]); // year 36 is in the future
  assert.deepEqual(dates("27001"), []); // future
  assert.deepEqual(dates("10200"), []); // 2010 is too old, and day 102 of 2000 is too old
});

test("4 digits with two real readings returns both", () => {
  // 1234: year digit 1 day 234 (2021-08-22), or day 123 year digit 4 (2024-05-02)
  assert.deepEqual(dates("1234"), ["2021-08-22", "2024-05-02"]);
});

test("date type from the words", () => {
  assert.equal(decodeStamp("BEST BY 03/15/2027", TODAY).kind, "best_by");
  assert.equal(decodeStamp("Best if used by: MAR 15 2027", TODAY).kind, "best_by");
  assert.equal(decodeStamp("BB 15 MAR 2027", TODAY).kind, "best_by");
  assert.equal(decodeStamp("USE BY 11/30/2026", TODAY).kind, "use_by");
  assert.equal(decodeStamp("EXP 2027-01-31", TODAY).kind, "use_by");
  assert.equal(decodeStamp("SELL BY 12/20/2026", TODAY).kind, "sell_by");
  assert.equal(decodeStamp("PACKED ON 1/5/2026", TODAY).kind, "pack");
  assert.equal(decodeStamp("12/22/2026", TODAY).kind, "unlabelled");
});

test("full dates", () => {
  assert.deepEqual(dates("BEST BY 12/22/2026"), ["2026-12-22"]);
  assert.deepEqual(dates("BEST BY 2026-12-22"), ["2026-12-22"]);
  assert.deepEqual(dates("BEST BY DEC 22 2026"), ["2026-12-22"]);
  assert.deepEqual(dates("BEST BY DEC 22, 2026"), ["2026-12-22"]);
  assert.deepEqual(dates("BEST BY 22 DEC 2026"), ["2026-12-22"]);
  assert.deepEqual(dates("BEST BY 22DEC2026"), ["2026-12-22"]);
  assert.deepEqual(dates("BEST BY 02/2027"), ["2027-02-28"]);
  assert.deepEqual(dates("BEST BY FEB 2028"), ["2028-02-29"]);
  assert.deepEqual(dates("BEST BY 12/22/26"), ["2026-12-22"]);
});

test("month/day and day/month both returned when both are real", () => {
  assert.deepEqual(dates("BEST BY 03/04/2027"), ["2027-03-04", "2027-04-03"]);
  assert.deepEqual(dates("BEST BY 05/05/2027"), ["2027-05-05"]);
});

test("impossible dates are dropped", () => {
  assert.deepEqual(dates("BEST BY 02/30/2027"), []);
  assert.deepEqual(dates("BEST BY 02/29/2027"), []);
  assert.deepEqual(dates("BEST BY 02/29/2028"), ["2028-02-29"]);
  assert.deepEqual(dates("BEST BY 13/13/2027"), []);
});

test("a pack date in the future is dropped", () => {
  assert.deepEqual(dates("PACKED ON 01/05/2027"), []);
});

test("unknown formats return nothing", () => {
  for (const s of ["A70319R 23:16", "", "UNREADABLE", "LOT 5521B", "BEST BY 03/27", "BEST BY MAR 27", "123", "1234567", "0000", "9999"]) {
    assert.deepEqual(dates(s), [], s);
  }
});

test("month names with dashes, slashes or a 2 digit year", () => {
  assert.deepEqual(dates("Best By Date: DEC 19 24"), ["2024-12-19"]);
  assert.deepEqual(dates("BEST BY 11-JAN-2027"), ["2027-01-11"]);
  assert.deepEqual(dates("USE BY JUL/26/27"), ["2027-07-26"]);
  assert.deepEqual(dates("BEST BY FEB 30 27"), []);
  assert.equal(decodeStamp("BEST BY DATE OCT 29 2026", TODAY).kind, "best_by");
});

test("a gap or dash in a 5 digit code says which end holds the year", () => {
  assert.deepEqual(dates("24 302"), ["2024-10-28"]);
  assert.deepEqual(dates("19-168"), ["2019-06-17"]);
  // without the dash 19324 has two readings
  assert.deepEqual(dates("19-324"), ["2019-11-20"]);
  assert.deepEqual(dates("193-24"), ["2024-07-11"]);
  assert.deepEqual(dates("1 155 14"), []);
});

test("4 digits carry a warning when one known maker's order gives another date", () => {
  assert.ok(decodeStamp("4193", TODAY).notes.some((n) => n.includes("Bush Brothers") && n.includes("April 19, 2023")));
  assert.ok(!decodeStamp("9324", TODAY).notes.some((n) => n.includes("Bush Brothers"))); // September has no day 32
});

test("a clock time beside the code is left out", () => {
  assert.deepEqual(dates("4193 23:16"), ["2024-07-11"]);
  assert.deepEqual(dates("BEST BY 12/22/2026 07:42"), ["2026-12-22"]);
  assert.deepEqual(dates("23:16"), []);
});
