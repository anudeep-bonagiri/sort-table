import { test } from "node:test";
import assert from "node:assert/strict";
import { pickStamp } from "./stamp.ts";

const TODAY = "2026-12-24";
const pick = (...l: string[]) => pickStamp(l, TODAY);

test("one line comes back as it is", () => {
  assert.equal(pick("4193"), "4193");
  assert.equal(pick("BEST BY 12/22/2026"), "BEST BY 12/22/2026");
});

test("words on their own line are joined to the date under them", () => {
  assert.equal(pick("BEST BY", "12/22/2026"), "BEST BY 12/22/2026");
  assert.equal(pick("Best if used by:", "MAR 15 2027", "L4193"), "Best if used by: MAR 15 2027");
});

test("a named date wins over a lot code or a made on date", () => {
  assert.equal(pick("BEST BY 12/22/2026", "4193 14:05"), "BEST BY 12/22/2026");
  assert.equal(pick("MFD: 12/07/2025", "EXP: 11/07/2027"), "EXP: 11/07/2027");
});

test("two bare dates are not chosen between", () => {
  assert.equal(pick("01.12.25", "01.06.27"), "01.12.25 01.06.27");
  assert.equal(pick("BEST BY 12/22/2026", "USE BY 01/30/2027"), "BEST BY 12/22/2026 USE BY 01/30/2027");
});

test("one hidden character stops the read", () => {
  assert.equal(pick("5?39"), "UNREADABLE");
  assert.equal(pick("BEST BY 12/22/2026", "L?193"), "UNREADABLE");
  assert.equal(pick(), "UNREADABLE");
  assert.equal(pick("UNREADABLE"), "UNREADABLE");
});

test("a code the decoder does not know is passed on whole", () => {
  assert.equal(pick("A70319R", "23:16"), "A70319R 23:16");
});
