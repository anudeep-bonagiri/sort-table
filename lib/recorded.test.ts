// The page replays saved replies with today's code. This holds what each replay must end in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHARTS } from "./charts.ts";
import { compare, type Read } from "./compare.ts";
import { decodeStamp } from "./decode.ts";
import { decide, type Facts } from "./decide.ts";
import { pickStamp } from "./stamp.ts";

const DAY = "2026-12-24";
const saved = (f: string) => JSON.parse(readFileSync(new URL(`../measure/${f}`, import.meta.url), "utf8")).rows as { file: string; looks: string[] }[];
const looks = (rows: { file: string; looks: string[] }[], file: string) => rows.find((r) => r.file === file)!.looks.map((l): Read => ({ lines: l.split(" / "), stamp: pickStamp(l.split(" / "), DAY), food: "", row: null }));
const can = CHARTS[0].rows.find((r) => r.id === "can-low-acid")!;
const answer = (stamp: string, look: Facts["look"]) => decide(decodeStamp(stamp, DAY), can, CHARTS[0], DAY, { look, recall: { state: "not done" } });

test("the real can: both looks give one date, and the answer is TOSS", () => {
  const [a, b] = looks(saved("real-photos.json"), "44.jpg");
  const both = compare(a, b, DAY);
  assert.equal(both.stamp, "21-09-2014");
  assert.equal(answer(both.stamp!, null).call, "TOSS");
});
test("the real lid: the looks differ, so it goes to the lead", () => {
  const [a, b] = looks(saved("real-photos.json"), "47.jpg");
  assert.notEqual(a.stamp, b.stamp);
  assert.equal(compare(a, b, DAY).agreed, false);
});
test("the drawn can: asks first, then KEEP or ASK", () => {
  const [a, b] = looks(saved("drawn-can.json"), "drawn-can.jpg");
  const both = compare(a, b, DAY);
  assert.equal(answer(both.stamp!, null).first, "look");
  assert.equal(answer(both.stamp!, "no").call, "KEEP");
  assert.equal(answer(both.stamp!, "yes").call, "ASK");
});
