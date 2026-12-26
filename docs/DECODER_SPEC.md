# Date decoder spec

The decoder is plain code. It takes the stamp text as copied from the label and today's date. It returns every date the stamp could mean in the formats listed here. A stamp in any other format returns no dates, and the verdict is "ask the lead".

One rule covers the rest: any doubt becomes "ask the lead". A KEEP that should not be one is the worst thing this tool can do.

All dates are calendar dates with no time and no time zone. "Today" is the date on the volunteer's phone.

## 1. Date type

The words next to the date set the type. Matching ignores case.

| Words on the label | Type |
| --- | --- |
| BEST BY, BEST BEFORE, BEST IF USED BY, BEST IF USED BEFORE, BEST BUY, BB, B.B., BBE | best by |
| USE BY, USE OR FREEZE BY, USE THRU, EXP, EXPIRES, EXPIRY, EXPIRATION, DO NOT USE AFTER | use by |
| SELL BY, SELL OR FREEZE BY, SELL THRU | sell by |
| PACKED ON, PACKED, PACKAGED, PACK DATE, PKG, PKD, MFG, MFD, MANUFACTURED, MADE ON, CANNED ON, PRODUCED, PRODUCTION DATE, LOT, BATCH | pack date |
| any of the above followed by DATE | the same type |
| no words, full date | unlabelled, handled like best by |
| no words, 4 or 5 digits | pack code (day of year) |

## 2. Full dates

- `YYYY-MM-DD`, `YYYY/MM/DD`: one meaning.
- `A/B/YYYY` or `A/B/YY` (also with `-` or `.`): month/day/year, and day/month/year too when that is also a real date. With a 2 digit year, year/month/day as well. All meanings are returned when they differ.
- `MM/YYYY`: the last day of that month.
- `MON DD YYYY`, `MON DD, YYYY`, `MON DD YY`, `DD MON YYYY`, `DDMONYYYY`: one meaning. The parts can also be joined by `-`, `/` or `.`.
- `MON YYYY`: the last day of that month.
- `A MON B` with two 2 digit numbers: day A in year 20B, and year 20A day B, when each is a real date.
- 6 digits after words such as BEST BY: MMDDYY, DDMMYY and YYMMDD, each kept when it is a real date.
- 8 digits after words: YYYYMMDD, MMDDYYYY and DDMMYYYY, each kept when it is a real date.
- 6 or 8 digits with no words may be a lot number. Section 4 says when they are read as a date.
- `YYYY MON DD`: one meaning. After words, `MM DD YYYY` and `MM DD YY` with spaces are read like the same date with slashes, and `MM YYYY` like `MM/YYYY`.
- Canada's two letter months (JA, FE, MR, AL, MA, JN, JL, AU, SE, OC, NO, DE) are read like the month names. The Canadian Food Inspection Agency publishes them.
- `MONDDYY` with no spaces, such as `OCT1927`: one meaning. `OCT2027` is read as the month and the year.
- A date is also found inside a longer line, such as `BEST BY 05/12/2027 L2 14:33 LOT 25127`. It has to come right after its words, and nothing else on the line may look like a date. With a pack date and a best by date on one line, the best by date counts. Two best by or use by dates give no date.
- A 2 digit year YY means 20YY.
- A full date is kept when its year is within 10 years of today, before or after. A reading that is 11 to 16 years old is kept apart as an old reading (section 5). If it is the only reading, it is the date.
- `MON DD YY` is read only as month, day, year. No maker in the test prints another order.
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
- The year digit always has an older reading: `4193` is also a 2014 can. The decoder returns the newest one and marks the stamp as a code. Section 5 says what happens then.
- Some makers order the digits another way. The ones in the test are in `lib/orders.ts`: Bush Brothers (month, day, year, from a list from about 2001, so it may be out of date), Napoleon, Yerba Prima, Twin City Foods and Deli Star. The digits cannot show which order was used. Only the brand can.
- Example: `4193` read on 2026-12-23 is day 193 of 2024, which is July 11, 2024. The other reading, day 419, is not valid.

## 4. Codes with more on them than a date

`lib/formats.ts` holds these. A rule is only in there when at least two makers printed codes that way in public notices and none of the 243 practice codes goes against it. One notice is linked in the file for each. A rule gives every date the digits could be, not the likeliest one.

| Shape | Example | Who prints it |
| --- | --- | --- |
| 5 digits, year and day of the year, with a plant, a line or the word LOT around them | `B25127` | Peak Cocktails (FDA H-0203-2025), Peanut Processors, Ventura Foods and others |
| the same shape with the shift first and one year digit is listed as a second date | `11002A` | Cucina Fresca (FDA F-2359-2012) |
| 4 digits, year digit and day of the year, or the day first, with a plant after them | `3269KT70` | Pringles (FDA F-1476-2014), Harry & David (FDA F-0561-2013) |
| 6 digits as month, day, year or year, month, day, alone or with a plant or a batch | `030122-50029`, `T041613C` | Cascade International (FDA F-0984-2023), Townsend Farms and 21 others |
| 8 digits as a date, alone or with a letter in front | `20250710` | Super World Trading (FDA H-0643-2026), Mediterranean Food, Freedom Snacks |
| month name run together with day, year and a plant or line | `420AUG071703` | J R Simplot (FDA F-3577-2017), Ito En |

- Nothing over ten years old. A day of the year is the day it was packed, so it is never in the future. 6 or 8 digits and month names can also be a best by date, so those may lie up to 3 years ahead, unless the word packed stands in front.
- With one digit for the year and letters around it, one of the dates has to be from the last 3 years, the longest limit on the chart. Otherwise any lot number would fit.
- 6 digits with a letter beside them are read only when they fit month, day, year. Lot number `181121U` fits year first and was made in 2023.
- 4 digits after the word LOT give no date. They are too often a count.
- Any of these digits can also be a plain lot number, so a KEEP asks for a look at the pack first (section 5) and says why.
- Tried and taken out, because a test on fresh codes caught them: a letter and 4 digits (`C2215F` is June 22, 2015 from a maker whose A is April), and 6 digits with a 3 digit batch (`020323126` was made in April).

Everything else returns no dates: `A70319R 23:16`, 7, 9 or 10 digits in a row, a letter and 4 digits, a day of the year with no year, 4 digits with a dash and a number, an empty stamp and the word UNREADABLE. A clock time next to a code (`4193 23:16`) is left out first.

## 5. Verdict

`lib/verdict.ts` reads the stamp and one chart line picked by food type. `lib/decide.ts` adds what the stamp cannot show. A chart line has one of three rules: a time limit after the date, "discard after date", or "inspect". Rules marked (ours) are not in the Arkansas Foodbank guidelines.

For each date the stamp could mean:

1. Inspect line: CHECK, with the chart's own words.
2. A printed date that has not passed: KEEP. (ours) If it is further ahead than the food is ever dated (5 years for shelf food, 3 for frozen, 1 for the rest), ASK, because the stamp may be misread.
3. A printed date that has passed, on a "discard after date" line: TOSS. That covers baby food and formula.
4. A printed date that has passed, on a time limit line: KEEP through the last day of the limit and TOSS after. This holds for best by, sell by, use by and expiration dates. The guidelines call use by a quality date on "canned goods, and other dry, shelf stable foods", and the chart is titled "Shelf Life After Expiration Date".
   - (ours) A use by or expiration date on cold, frozen, bakery or produce lines, inside the limit: ASK. The guidelines do not call use by a quality date there.
   - (ours) "Do not use after", inside the limit: ASK.
   - Meat, inside the limit: ASK. Page 8 says all meat must be frozen on or before the use-by date, and a stamp cannot show that.
5. Pack date or pack code: a "discard after date" line and the meat line give ASK. A time limit line gives KEEP through the last day of the limit counted from the pack date. (ours) After that it gives CHECK, not TOSS.

If every meaning gives the same verdict, that verdict stands and the screen shows the oldest date. If they differ, ASK. No dates gives ASK.

A KEEP then has to pass these, all (ours):

- **A look at the pack.** A 4 or 5 digit code, or a short date with an old reading, asks one question: is it rusty, faded or clearly old? If another maker's known order would not be a KEEP, the question names that brand too. "Yes, or not sure" is ASK. No answer, no verdict.
- **Recalls.** Any match for the brand in FDA recall data makes the verdict ASK, whatever it was. If the check was not done or failed, the verdict says so. Baby food and formula get no KEEP until the check is done, and the open baby food recalls are listed by name in case the brand was misspelled.
- **A photo read is confirmed.** The person confirms the stamp and the food line first.
- **The phone's date** must not be earlier than the day the chart was copied.

Adding a limit: years and months move the calendar date and clamp to the last day of a shorter month (Feb 29 plus 1 year is Feb 28). Weeks are 7 days.

An answer belongs to one stamp. Typing a new stamp clears the look, the recall answer and the photo.

## 6. The tally

An item counts toward "kept past its printed date" only when it has a printed date, today is after that date, and the verdict is KEEP. Pack codes never count.

## 7. The printed sheet

`/print` gives each chart line one "keep if this or later" date, for best by, sell by and unlabelled dates only.

- A sheet covers 7 days, today and the 6 after it. Dates are worked out for the last of those days, so the sheet never keeps something the chart would toss during its week. An item just older than the printed date goes to the lead, not the bin.
- The printed date is the oldest one that gives KEEP on that last day, using the same limit sum as section 5. The day before it gives TOSS.
- Limits counted in days or weeks are printed as a rule ("Up to 3 weeks past the date").
- Meat says it must be frozen by its date, and sends doubt to the lead.
- "Discard after date" lines say "Never past the date". "Inspect" lines show the chart's own words.
- Pack codes are not on the sheet. They need the phone or the lead.

## Not handled yet

- Most codes only one maker uses, such as letters for the day or the year.
- `BEST USED BY`, `ENJOY BY` and other words not in section 1. A date after them counts as a date with no words, which is handled like best by. Next to a second date they stop the read.
- Bare 4 digits meant as MMYY or MMDD, and maker orders nobody has published. They are read as day-of-year codes. A plain lot number can look like one too.
- Orders with the day before the month after a year, such as YYYY/DD/MM. No maker in the test uses one.

## How it is measured

`measure/codes.json` holds published codes with what the source says each one means. `node measure/run.mjs` scores the decoder on them twice: as of the day each source was published, and as if every one were found today. That result was made with the rules of December 24, kept in `measure/decode-dec24.ts`. `measure/codes-fresh.json` and `measure/codes-second.json` hold the codes collected on December 26 to test the rules in section 4. The results are in docs/PROOF.md and on the page /how-often-wrong.
