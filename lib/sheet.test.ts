import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeStamp } from "./decode.ts";
import { judge } from "./verdict.ts";
import { CHARTS } from "./charts.ts";
import { addDays, oldestKeep, sheetEnd, sheetLines, SHEET_DAYS } from "./sheet.ts";

const chart = CHARTS[0];
const call = (date: string, row: (typeof chart.rows)[number], today: string) => judge(decodeStamp(`BEST BY ${date}`, today), row, today).call;

test("the sheet printed on December 24, 2026", () => {
  assert.equal(sheetEnd("2026-12-24"), "2026-12-30");
  const line = (id: string) => sheetLines(chart, "2026-12-24").find((l) => l.row.id === id)!;
  assert.equal(line("can-low-acid").oldest, "2023-12-30");
  assert.equal(line("can-high-acid").oldest, "2025-06-30");
  assert.equal(line("milk").words, "Up to 1 week past the date");
  assert.equal(line("prepared").words, "Up to 3 days past the date");
  assert.equal(line("baby").words, "Never past the date");
});

test("month ends and leap days", () => {
  const cans = chart.rows.find((r) => r.id === "can-low-acid")!;
  assert.equal(oldestKeep(cans, "2027-02-28"), "2024-02-28"); // Feb 28 and Feb 29, 2024 both run to Feb 28, 2027
  assert.equal(oldestKeep(cans, "2027-03-01"), "2024-03-01");
});

test("paper and phone agree on every dated line, for every print day over 4 years", () => {
  let checked = 0;
  for (let today = "2026-12-01"; today < "2030-12-01"; today = addDays(today, 1)) {
    for (const { row, oldest } of sheetLines(chart, today)) {
      if (!oldest) continue;
      for (let i = 0; i < SHEET_DAYS; i++) assert.equal(call(oldest, row, addDays(today, i)), "KEEP", `${row.id} ${oldest} on day ${i} of ${today}`);
      assert.equal(call(addDays(oldest, -1), row, sheetEnd(today)), "TOSS", `${row.id} day before ${oldest}, sheet of ${today}`);
      checked++;
    }
  }
  assert.ok(checked > 10000, String(checked));
});
