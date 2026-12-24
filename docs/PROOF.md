# Proof it runs live

Newest last. Each entry is a real run of the sponsor's tech in this project.
- `hack prove -- <command>` runs the command with .env.local loaded and records what it printed.
- `hack prove --saw "what you saw"` records a run only a person can do: a camera on your face, a phone, a device.

## 2026-12-23 22:08 PASS command: `node spike/openfda.mjs`
Commit: no commit yet
Exit 0 in 1 s
```
query: brand "Smucker", product words "peanut butter", no API key
answered in 583 ms, 22 matching recall reports
feed last updated: 2026-12-16, newest report date in feed: 20261216
- F-1126-2022 | 20220608 | Terminated | The JM Smucker Company LLC | JIF 40 OUNCE CRUNCHY PEANUT BUTTER
- F-1116-2022 | 20220608 | Terminated | The JM Smucker Company LLC | JIF 33.5 OUNCE NO ADDED SUGAR CREAMY PEANUT BUTTER
- F-1112-2022 | 20220608 | Terminated | The JM Smucker Company LLC | JIF NATURAL PEANUT BUTTER  packaged in 0.64oz and 96 count
PASS: openFDA can be searched by brand and product words without a key.
```

## 2026-12-23 22:13 PASS command: `npm test`
Commit: 815bbe8
Exit 0 in 0 s
```
> sort-table@0.1.0 test
> node --test "lib/*.test.ts"
✔ leap years (0.441333ms)
✔ day of year (0.109ms)
✔ the demo can: 4193 is July 11, 2024 (0.87175ms)
✔ year digit is the most recent year not in the future (0.066917ms)
✔ year digit rollover in January (0.863333ms)
✔ day 366 only exists in a leap year (0.179584ms)
✔ 5 digit codes (4.739792ms)
✔ 4 digits with two real readings returns both (0.113709ms)
✔ date type from the words (0.146666ms)
✔ full dates (0.137167ms)
✔ month/day and day/month both returned when both are real (0.058291ms)
✔ impossible dates are dropped (0.154459ms)
✔ a pack date in the future is dropped (0.059125ms)
✔ unknown formats return nothing (0.069916ms)
✔ every chart line is well formed (0.486333ms)
✔ adding a limit (0.164334ms)
✔ the demo can: 4193, low-acid can, Arkansas chart is KEEP (1.166584ms)
✔ the same can under a shorter chart line is CHECK, not TOSS (0.352667ms)
✔ macaroni one day past best by is KEEP and counts in the tally (0.091209ms)
✔ not past the date is KEEP and does not count in the tally (0.060291ms)
✔ the last day of the limit is KEEP, the day after is TOSS (0.072542ms)
✔ use by is never extended (0.080667ms)
✔ baby food is never extended (0.116542ms)
✔ inspect lines give CHECK with the chart words (0.097ms)
✔ unknown stamp is ASK (0.057708ms)
✔ two meanings with different answers is ASK (4.594209ms)
✔ two meanings with the same answer uses the oldest (0.099125ms)
ℹ tests 27
ℹ suites 0
ℹ pass 27
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 86.751833
```
