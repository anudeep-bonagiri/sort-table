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
