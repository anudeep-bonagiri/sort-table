# Date decoder spec

The decoder is plain code. It takes the stamp text as copied from the label and today's date. It returns every date the stamp could mean. It never guesses. A stamp it does not know returns no dates, and the verdict is "ask the lead".

All dates are calendar dates with no time and no time zone. "Today" is the date on the volunteer's phone.

## 1. Date type

The words next to the date set the type. Matching ignores case.

| Words on the label | Type |
| --- | --- |
| BEST BY, BEST BEFORE, BEST IF USED BY, BEST IF USED BEFORE, BB, BBE | best by |
| USE BY, EXP, EXPIRES, EXPIRY, DO NOT USE AFTER | use by |
| SELL BY | sell by |
| PACKED ON, PACKED, PACK DATE, PKD, MFG, MFD | pack date |
| any of the above followed by DATE | the same type |
| no words, full date | unlabelled, handled like best by |
| no words, 4 or 5 digits | pack code (day of year) |

## 2. Full dates

- `YYYY-MM-DD`, `YYYY/MM/DD`: one meaning.
- `A/B/YYYY` or `A/B/YY` (also with `-` or `.`): month/day/year, and day/month/year too when that is also a real date. Both meanings are returned when they differ.
- `MM/YYYY`: the last day of that month.
- `MON DD YYYY`, `MON DD, YYYY`, `MON DD YY`, `DD MON YYYY`, `DDMONYYYY`: one meaning. The parts can also be joined by `-`, `/` or `.`.
- `MON YYYY`: the last day of that month.
- `A MON B` with two 2 digit numbers: day A in year 20B, and year 20A day B, when each is a real date.
- 6 bare digits: MMDDYY, DDMMYY and YYMMDD, each kept when it is a real date.
- 8 bare digits: YYYYMMDD and MMDDYYYY, each kept when it is a real date.
- A 2 digit year YY means 20YY.
- A full date is kept only when its year is within 10 years of today, before or after.
- `MM/YY`, `MM/DD` with no year, and `MON NN` are not decoded. They could be a month and year or a month and day.

## 3. Day-of-year pack codes

A bare number of 4 or 5 digits is read as a pack code.

- 4 digits: `YDDD` (year digit, then day of year) and `DDDY` (day of year, then year digit).
- 5 digits: `YYDDD` and `DDDYY`. With a space or a dash after the year or before it (`24 302`, `193-24`), only the reading that fits the gap is tried.
- Day of year runs 001 to 365, and 366 only in a leap year. Day 000 and days above 366 are not valid.
- A year is a leap year when it divides by 4, except century years, which must divide by 400.
- A single year digit means the most recent year ending in that digit whose date is not after today. Only the 10 years ending this year are tried. Example: on 2026-12-23, digit 4 means 2024 and digit 7 means 2017.
- If the most recent matching year does not have that day (day 366 in a year that is not a leap year), there is no date for that reading. The decoder does not fall back 10 more years.
- A 2 digit year YY means 20YY. It is kept only when the date is not after today and the year is one of the 10 years ending this year.
- A pack date cannot be in the future. Any reading after today is dropped.
- 4 digits carry a warning when `MDDY` (month, day, day, year digit) is also a real past date. Bush Brothers has used that order. The warning names the other date and says to ask the lead if that is the brand. It does not change the verdict.
- Example: `4193` read on 2026-12-23 is day 193 of 2024, which is July 11, 2024. The other reading, day 419, is not valid.

## 4. Unknown formats

A clock time next to a code (`4193 23:16`) is left out first. Anything else returns no dates. That includes maker codes with letters such as `A70319R 23:16`, an empty stamp and the word UNREADABLE.

## 5. Verdict

The verdict uses one chart line picked by food type. A chart line has one of three rules: a time limit after the date, "discard after date", or "inspect".

For each date the stamp could mean:

1. Inspect line: CHECK, with the chart's own words.
2. Use by: KEEP on or before the date, TOSS after it. Use by dates are never extended.
3. Best by, sell by or unlabelled: KEEP on or before the date. After it, a "discard after date" line gives TOSS. A time limit line gives KEEP through the last day of the limit and TOSS after.
4. Pack date or pack code: a "discard after date" line gives ASK THE LEAD. A time limit line gives KEEP through the last day of the limit counted from the pack date. After that it gives CHECK, not TOSS, because the chart counts from the printed date and a pack date is earlier than that.

Adding a limit: years and months move the calendar date and clamp to the last day of a shorter month (Feb 29 plus 1 year is Feb 28). Weeks are 7 days.

If every meaning gives the same verdict, that verdict stands and the screen shows the oldest date. If the meanings give different verdicts, the verdict is ASK THE LEAD.

No dates gives ASK THE LEAD.

## 6. The tally

An item counts toward "kept past its printed date" only when its type is best by, sell by or unlabelled, today is after the date, and the verdict is KEEP. Pack codes never count.

## 7. The printed sheet

`/print` gives each chart line one "keep if this or later" date, for best by, sell by and unlabelled dates only.

- A sheet covers 7 days, today and the 6 after it. Dates are worked out for the last of those days, so the sheet never keeps something the chart would toss during its week. An item just older than the printed date goes to the lead, not the bin.
- The printed date is the oldest one that gives KEEP on that last day, using the same limit sum as section 5. The day before it gives TOSS.
- Limits counted in days or weeks are printed as a rule ("Up to 3 weeks past the date").
- "Discard after date" lines say "Never past the date". "Inspect" lines show the chart's own words.
- Pack codes are not on the sheet. They need the phone or the lead.

## Not handled yet

- Maker specific codes with letters for months or plants.
- `BEST USED BY` with no IF, `B.B.` with dots, and dates such as `2013 June 12`. These turned up in the held out codes, so they were left alone to keep that test honest.
- Bare 4 digits meant as MMYY, MMDD, MDDY or YMDD. They are read as day-of-year codes, and the two readings usually disagree, which sends them to the lead.

## How it is measured

`measure/codes.json` holds published codes with what the source says each one means. `node measure/run.mjs` scores the decoder on them, each as of the day its source was published. The results are in docs/PROOF.md and on the page /how-often-wrong.
