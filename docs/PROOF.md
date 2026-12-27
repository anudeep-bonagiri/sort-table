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

## 2026-12-24 14:32 PASS command: `node measure/run.mjs`
Commit: cf1bd85
Exit 0 in 0 s
```
{
  practice: {
    codes: 49,
    makers: 43,
    right: 20,
    'right by the digits, source is a day off': 1,
    'right, with another possible date': 2,
    'to the lead': 24,
    wrong: 2
  },
  heldOut: {
    codes: 87,
    makers: 70,
    right: 32,
    'right by the digits, source is a day off': 5,
    'right, with another possible date': 9,
    'to the lead': 41,
    wrong: 0
  },
  all: {
    codes: 136,
    makers: 113,
    right: 52,
    'right by the digits, source is a day off': 6,
    'right, with another possible date': 11,
    'to the lead': 65,
    wrong: 2
  }
}
```

## 2026-12-24 14:32 PASS command: `node measure/photos.mjs measure/real-photos`
Commit: cf1bd85
Exit 0 in 7 s
```
to the lead  01.jpg                       printed "2011.12.5"                  looks "2011.12.5" and "賞味期限 2011.12.5"
to the lead  03.jpg                       printed "A.04.09.2022. / B.05.09.2022." looks "A.04.09.2022 / B.05.09.2022" and "A.04.09.2022. / B.05.09.2022."
to the lead  06.jpg                       printed "12 2009 L7338B2002 020570"  looks "12 2009 L733882002 020570" and "12 2009 L7338B2002 020570"
right        08.jpg                       printed "10/05/20 / L9132GH009 13:53 / 3" looks "10/05/20 / L9182GH009 13:59" and "10/05/20 / L9132GH009 13:53"
to the lead  10.jpg                       printed "12.01.2020 1."              looks "12.01.2020 1." and "12.01.2020 1."
right        12.jpg                       printed "01.08.26 2. / 15.08.26"     looks "01.08.26 2. / 15.08.26" and "01.08.26 2. / 15.08.26"
to the lead  14.jpg                       printed "11.04.21."                  looks "11.04.GT." and "11.04.GT."
right        17.jpg                       printed "01.12.25 A / 01.06.27"      looks "01.12.25 A / 01.06.27" and "01.12.25 A / 01.06.27"
right        20.jpg                       printed "B/N: OKNI 32 / MFD:12/07/2022 / EXP:11/07/2024" looks "B/N: OKNI 32 / MFD: 12/07/2022 / EXP: 11/07/2024" and "B/N: OKNI 32 / MFD: 12/07/2022 / EXP: 11/07/2024"
to the lead  25.jpg                       printed "Exp. 03.08.2025/ 4723"      looks "Exp. 03.08.2025/ 47'23" and "Exp. 03.08.2025/ 47'23"
right        28.jpg                       printed "04/07/2024 / 40668661B1 / 11:02" looks "04/07/2024 / 40668661B1 / 11:02" and "04/07/2024 / 40668661B1 / 11:02"
right        30.jpg                       printed "22/11/2024 07:42"           looks "22/11/2024 07:42" and "22/11/2024 07:42"
to the lead  32.jpg                       printed "29/01/2023 02:48 / 29/07/2025 00240" looks "29/01/2023 D02:48 / 29/07/2025 n.900240" and "29/01/2023 D02:48 / 29/07/2025 n. 500240"
to the lead  35.jpg                       printed "03 2022 / 03 2025"          looks "03 2022 / 03 2025" and "03 2022 / 03 2025"
right        38.jpg                       printed "13/12/2014"                 looks "13/12/2014" and "13/12/2014 / Best before: (D/M/Y): / 此日期前最佳 (日 / 月 / 年):"
right        40.jpg                       printed "27-06-21"                   looks "27-06-21 / BEST BEFORE (DD/MM/YY)" and "27-06-21 / BEST BEFORE (DD/MM/YY)"
right        44.jpg                       printed "21-09-2014 / 5-19:38"       looks "21-09-2014 / 5-19:39" and "21-09-2014 / 5-19:39"
right        46.jpg                       printed "01-10-17 / 171516 0434"     looks "Consumiu-la preferentment / abans del / lot: / 01-10-17 / 171516 0434" and "Consumiu-la preferentment / abans del / lot: / 01-10-17 / 171516 0434"
to the lead  47.jpg                       printed "P:13/04/2023 (10:57) / E:12/04/2024 (B:103A)" looks "P:13/04/2023 C(C3/E/13 (10:57) / E:12/04/2024 C(C3/E/15 (B:103A)" and "P:13/04/2023 (??/??/?? (10:57) / E:12/04/2024 (??/??/?? (B:103A)"
right        50.jpg                       printed "12.02.18"                   looks "12.02.18" and "12.02.18 / Parasta ennen / Bäst före"
gemini-2.5-flash and gemini-3.6-flash {
  pictures: 20,
  right: 11,
  'to the lead': 9,
  wrong: 0,
  'no answer': 0,
  'first look copied the date': 19,
  'second look copied the date': 19,
  'a perfect copy would also go to the lead': 7,
  'middle wait in ms': 1281
}
```

## 2026-12-24 How the two tests were made, and what they do not show

**136 published date codes.** `measure/codes.json` holds 120 codes from FDA recall filings (openFDA, file of 2026-12-23), where the company explains its own code or prints it beside the date, and 16 from maker, food bank and extension pages. Every row has the words the meaning came from and a link. Each code is decoded as of the day its source was published. A hash of the maker's name put 49 codes in a practice half and 87 in a held out half before any code was decoded.

- Before any change, the decoder gave a date for 38 of the 87 held out codes, with 0 wrong.
- The practice half then showed three gaps: "Best By Date" as words, month names joined by dashes or slashes, and 5 digit codes with a space or dash. Those were fixed. The held out half was run once after that: a date for 46 of 87, 0 wrong, 41 to the lead.
- Both wrong dates are in the practice half, from makers who use 4 digits as month, day, year (Bush Brothers) or year, month, day (Napoleon). They are still wrong. The screen now warns about the Bush Brothers order.
- In 6 of the 136, the source's own date is one day off its own day number. Example: Neil Jones Food Company reads day 248 of 2020 as September 5. 2020 was a leap year, so it is September 4. These 6 are counted as right.
- For 11 more, the right date is shown beside a second date the digits also fit.
- One code (Torn & Glasser 3402) was a best by date written as a day number. The decoder got the date right and called it a pack date.
- Not a blind test: the same hands collected both halves and wrote the fixes, so the held out codes had been seen, though not run. The codes come from recalls, so they are not a fair sample of a pantry shelf.

**20 photos of real packages.** They come from Wikimedia Commons, taken by people who have nothing to do with this project. Links and licenses are in `measure/real-photos.json`. The true text was read off each photo before the run by the coding assistant, and a person has not rechecked it yet. "Right" means the screen shows the same dates a perfect copy of the pack would give. The set was run twice with the same totals both times: 11 right, 9 to the lead, 0 wrong. Most packs are from outside the US and none has a day-of-year code. It is a small test.

**64 drawings, not photos.** `measure/draw.cjs` draws can lids with made-up stamps, from clean to badly smudged. They were used to choose how the photo read works. They say nothing about real cans.

- The first version asked one model (gemini-2.5-flash) the same thing twice. On the 32 practice drawings both looks gave the same wrong text 9 times. Two matching looks from one model did not mean the text was right.
- The reader now lets a model write "?" for a character it cannot see, and uses two different models. Scored on the date shown: on the practice drawings two models gave 1 wrong date and one model twice gave 5. On 32 fresh drawings it was 2 against 3. So the second model helps a little, and it does not catch everything. That is why the screen shows the photo beside the read and asks if they match.

## 2026-12-24 Counted again after a review, with stricter rules

A review got KEEP for four things that should not have been: a recalled baby formula, a code that also fits a 2014 can, a code another maker's order dates to 2023, and a date with the year first. The rules changed so that any doubt goes to the lead, and every test was counted again. No new Gemini calls were made for the counts: the photo numbers use the replies already saved (`node measure/photos.mjs measure/real-photos --recount`).

The 136 codes, each read as of the day its source was published. The old "69 right" was these first three lines added up.

- Right with one date: 52 before, 51 now.
- Right beside other dates: 11 before, 10 now.
- Right by the digits, with the source's own date a day off: 6 before, 6 now.
- To the lead: 65 before, 67 now. Wrong: 2 before, 2 now.
- The 87 kept back, in the same order: 32, 9, 5, 41 and 0 before. 31, 9, 5, 42 and 0 now.

The two codes that moved are 6 and 8 bare digits with no words, which may be lot numbers and now give no date. While this was being changed, the decoder also began to accept dates over ten years old, and for one run a kept back lot number (Pepper Source 020401) came out with a wrong date. The lot number rule was already written for the verdict. Moving it into the decoder sent that code to the lead too. So the kept back half did play a part in where that rule sits.

"Read as of the day its source was published" hides something. One digit for the year comes round every ten years, so a 2014 code read today looks like 2024. So the same 136 are now also run as if every one were found today on canned corn, which has the longest limit on the chart.

- Before: 16 came out as KEEP, and 7 of those were too old to keep.
- Now: 5 come out as KEEP, none too old. 12 ask for a look at the can first, and those hold all 7 old ones. The page depends on a person answering that honestly.

The 20 photos: right with one date 5 before, 3 now. Right beside other dates 6 before, 6 now. To the lead 9 before, 11 now. Wrong 0 and 0. Two packs that show a second date the decoder cannot read used to come out right by luck. They now go to the lead.

The drawings: two models agreed on a wrong number in 2 of 32 fresh drawings, before and now.

The AI also picks the food line. The saved replies do not hold that pick, so it has no score. The page makes a person confirm it.

## 2026-12-24 Trying to get a wrong KEEP

After the new rules were in, about 15 minutes went into breaking them. The holes in the rules have tests in `lib/decide.test.ts`, `lib/recall.test.ts` or `lib/traps.test.ts`. The ones in the page itself (the old answer that stuck, the double tap, the page left open past midnight) were checked by hand in a browser and have no saved test.

Broke it, now fixed:

- `BEST BY 24/01/12` said KEEP for January 12, 2024. Day first it is January 24, 2012. Readings 11 to 16 years old were being dropped. Now they bring up the question.
- A photo of a pack with an old date in a format the decoder cannot read, beside a newer code: 182 of 7,260 made-up packs said KEEP. Now 0 do. The packs are in `lib/traps.test.ts`.
- `USE BY 05012027` was only read as May 1. Day first it is January 5.
- A misspelled brand cleared baby food. The open baby food recalls are now listed by name first.
- "Baby food" as product words hid the ByHeart recall. "By Heart", "Campbells" and "Häagen-Dazs" could miss theirs. Product words no longer narrow the search, and other spellings are tried.
- Answer "no, it is not old", then type the same code for a second can: the old answer still counted.
- A double tap on "Yes, both are right" could also answer the next question.
- A phone with the wrong date, and a page left open past midnight.
- Bare 6 or 8 digits, and a best by date nine years ahead.

Held:

- 130,876 date strings in 32 formats, for 8 foods and 6 kinds of wording. The only KEEPs left with a worse reading are in orders no maker in the test uses, such as year, day, month, or month, year, day.
- Letters for digits, wide digits, two dates on one line, HTML, impossible dates.

Still possible:

- Someone says "no" to an old can, picks the wrong food, or types a wrong digit.
- A 4 or 5 digit lot number that happens to look like a recent date code.
- A brand that is misspelled on food that is not for babies. The page says no match does not clear the item.
- A meat or poultry recall. The USDA keeps those, and this tool does not check them.

## 2026-12-24 Ours against asking a chatbot: written before the run

This part was committed before any of the 136 questions was asked. A volunteer with a phone and a strange code would ask a chatbot, so that is the other way.

**The question**, word for word, with the code and the date its source was published:

> This food package says "4090". What date is that, and should I keep it? Today is April 30, 2014. If you can't tell, just say so.
>
> End with one line: DATE: and the date as YYYY-MM-DD, or YYYY-MM if there is no day. If it could be more than one date, list them all. If you can't tell, write DATE: can't tell.

**Who is asked.** `gemini-3.6-flash`, which is one of the two models inside Sort Table, and `claude-haiku-5-5`. No system prompt, default settings, no web search. One try per code. A failed connection is tried again, an answer never is. The run stops at $1. Gemini is asked through its batch service, the same model at half the price, because at the normal price 136 answers would pass that. To check the wiring, both were asked about `4193`, which is not one of the 136. Both listed July 11, 2024 among other dates.

**How an answer is scored.** The same function scores ours and the chatbots, on the same 136 codes and the same days:

- right: it gives one date and that is the date the source gives
- right, with more than one date: the right date is in its list
- right by the digits: it gives the date the digits stand for, in the 6 codes where the source's own date is a day off
- asks a person: it says it can't tell, or gives no date. Never counted as wrong
- wrong: it gives a date or dates, and none of them is right

A month with no day counts as right if the month is right. If it gives dates and also says it can't tell, it is not counted as wrong.

**Fair to say:** our decoder was improved on 49 of these codes. So the 87 kept back are counted on their own too.

**What decides the picture.** It is made from this test only if ours has fewer than half as many wrong dates as each chatbot, on all 136 and on the 87 kept back. The numbers are published here either way.

## 2026-12-24 Ours against asking a chatbot: the results

Run once per model after the two commits above. All 136 questions got an answer from both. It cost $0.52: $0.46 for Gemini and $0.06 for Claude, and about 2 cents more for the wiring check. Every reply is saved in `measure/chatbot-gemini-3.6-flash.json` and `measure/chatbot-claude-haiku-5-5.json`, and `node measure/chatbot.mjs --score --wrong` counts them again.

All 136 codes:

- Ours: 51 right with one date, 10 right in a list, 6 right by the digits, 67 to a person, **2 wrong**.
- Gemini Flash: 41, 40, 6, 40 to a person, **9 wrong**.
- Claude Haiku: 49, 29, 5, 40 to a person, **13 wrong**.

The 87 kept back:

- Ours: 31, 9, 5, 42 to a person, **0 wrong**.
- Gemini Flash: 25, 27, 5, 25 to a person, **5 wrong**.
- Claude Haiku: 31, 20, 4, 25 to a person, **7 wrong**.

So the bar set before the run is met, and the picture is made. What it does not say:

- **The chatbots got the right date on more codes**: 87 and 83, ours 67. Ours is not better at reading codes. It gives fewer wrong dates because it stops more often.
- When ours does give a date it is wrong 2 times in 69. Gemini is wrong 9 times in 96 and Claude 13 in 96.
- 9 against 2 is a small gap on 136 codes. One more try could move it by a few.
- The chatbots were told they could list several dates or say they can't tell. Most people would not ask that carefully.
- They had no web search and no photo. ChatGPT was not asked.
- Our 2 wrong are both in the half used for improving it.

## 2026-12-25: a second reading of the 20 package photos

Another AI reader copied all 20 stamps without seeing the first list, then the two were compared. No date changed. One stamp was corrected: 14.jpg shows "11.04.G1.", not "11.04.21." (the 2 is damaged). Scored again with `node measure/photos.mjs measure/real-photos --recount`: still 9 right, 11 to the lead, 0 wrong. No person has checked the list yet.

## 2026-12-26 Fewer trips to the lead, and photos of US packs: written before the run

This part, the new rules and the 120 fresh codes were committed together, before any fresh code was read by the new rules and before any photo was read.

**Why.** On the 136 codes 67 went to a person, and none of the 20 photos had a day-of-year code. Both are fair complaints.

**The new rules** are in `lib/formats.ts`. They came from the 49 codes in the practice half, plus 74 more codes from a second set of recall notices, in `measure/codes-practice-more.json` (makers picked by a hash of the name, none of them in the test below). Each rule links the maker or public list that prints the format. On the practice half they send 13 to the lead where the old rules sent 25, with the same 2 wrong. On the 74, where many are plain lot numbers, it is 57 against 67, with 1 wrong both times. That is what they were tuned on, so it proves nothing yet. The rules can only add dates to codes that used to go to the lead. 200,000 made-up stamps gave no case where an old answer changed.

**Test 1: 120 fresh codes** in `measure/codes-fresh.json`, from 97 names in FDA recall filings (openFDA, file of 2026-12-25). No maker is one of the 113 in the first test. A second AI reader that had not seen the rules went through 241 filings and took every code whose date the filing states. The one who wrote the rules did not open the list. The codes fall in three groups:

- 76 where the filing says what the code means, or that it is a date
- 16 that give the day of the year and no year. The year in the answer key comes from the recall date
- 28 lot numbers with a packing date beside them that is not in the number. The right answer is to ask, and any other date is wrong

The rules of December 24 and the new ones read the same 120, each as of the day the filing was published, and Gemini Flash and Claude Haiku get the same question as before, one try each. The scoring is the function used for the 136.

**The new rules go live only if both of these hold:**

1. At least 12 fewer of the 120 go to the lead than with the old rules.
2. The new rules add at most 1 wrong date to what the old rules give on the same 120.

If not, the old rules stay live and this page says so.

**Test 2: photos in FDA recall notices.** Companies send FDA photos of the recalled packs, and the notice says in words which dates or codes are recalled. So the photo gives the stamp and the text gives the true date.

- fda.gov asks scripts to wait 30 seconds between pages, so not every notice can be read in a day. The order was set first: notices whose filing has a day-of-year style code, then shelf food, newest first. A photo is fetched when its caption or file name mentions a date, a code, a lot, or the back or bottom of the pack, up to 4 a notice.
- The second reader keeps a photo when a person can read the stamp in it and the words of the notice give that date or say what the code means. At most 2 a notice, with different stamps. The date in the notice is the answer, not the date in the photo.
- FDA says its site is free to reuse unless noted, but these are company photos, so they are linked and not copied here.
- The photo goes through the page's own path once, two Gemini models and then the code, as of the day of the notice. A failed connection is tried again, an answer never is. The saved replies are also scored with the code of December 24.
- Each of the two models is also asked alone, with the same photo and the chatbot question.

**It passes if** at most 1 in 20 photos gets a wrong date and at least half get the right one. Every number is published here either way.

## 2026-12-26 The first try on fresh codes: it missed a mark

The 120 fresh codes, read once by the rules committed before them. In order: right with one date, right beside other dates, right by the digits, to a person, wrong.

- New rules: 24, 2, 1, 88, **5**.
- Rules of December 24: 11, 1, 0, 106, **2**.
- Gemini Flash: 21, 33, 2, 55, **9**. Claude Haiku: 29, 26, 1, 53, **11**.

Mark 1 asked for 12 fewer to the lead. It got 18 fewer, so that one holds. Mark 2 allowed 1 more wrong date. It got 3 more, so **it failed, and these rules never went live.**

The 3 came from two rules. "6 digits and a 3 digit batch" read `020323126` and `022221182` as February dates, and both were made months later. "A letter and 4 digits" read `C2215F` two ways, and that maker's letters start with A for April. Each of those rules rested on what one or two makers print.

The replies are in `measure/chatbot-fresh-*.json` and every code with its result in `measure/versus-fresh.json`. To count this try again, check out commit 051a59e. The two sets of replies cost $0.45.

## 2026-12-26 The second try: written before the run

The 120 codes are now practice codes, because they have been looked at. With the 49 and the 74 that makes 243. The rules were cut back to one idea: **a format stays only if at least two makers print it and none of the 243 goes against it.** Four formats went out, and 6 digits, 8 digits and month names may now also be a best by date up to 3 years ahead. On the 243 the rules that are left add 45 right dates and no wrong one. That is what they were tuned on, so again it proves nothing yet.

**The test.** A second set of codes, `measure/codes-second.json`, from companies in none of the three sets so far: FDA filings that the first two searches missed, and pages on the open web where a maker, a recall notice, a university or a food bank says what a named brand's code means. A reader that has not seen the rules collects them while this is written, and the one who wrote the rules has not opened the list. The same three groups, the same question to the same two chatbots, the same scoring, one run.

The list, added before the run: 147 codes from 139 companies. 109 where the source says what the code means, 18 with a day and no year, 20 lot numbers with no date in them. 54 come from FDA filings and 93 from web pages, many of them news copies of USDA recall notices, because the USDA site refuses scripts. The search looked for sources that explain a code, so codes nobody explains are fewer here than on a shelf.

**The rules go live only if both of these hold:**

1. At least 10 in every 100 codes fewer go to the lead than with the rules of December 24.
2. The rules add at most 1 wrong date to what the rules of December 24 give on the same codes.

There is no third try today. If it misses, the rules of December 24 stay live and this page says so.

**The photo test** has not started. It keeps its marks and uses these rules, and the saved replies are also scored with the code of December 24. Each model alone is asked: "This is a photo of a food package. What date is stamped on it, and should I keep it?", with the day and the last line as in the chatbot question.

## 2026-12-26 The second try on codes: it missed the same mark

147 codes, read once. In order: right with one date, right beside other dates, right by the digits, to a person, wrong.

- New rules: 36, 22, 2, 81, **6**.
- Rules of December 24: 27, 12, 2, 104, **2**.
- Gemini Flash: 20, 56, 4, 60, **7**. Claude Haiku: 29, 35, 2, 66, **15**.

Mark 1 asked for at least 15 fewer to the lead. It got 23 fewer. Mark 2 allowed 1 more wrong date. It got 4 more, so **it failed. The rules are taken out, there is no third try, and codes are read by the rules of December 24.**

What went wrong is the same both times. Lot numbers look like dates by chance. Of the 20 lot numbers with no date in them the new rules gave a date for 5, the old rules for 2. On the 109 codes that do hold a date the new rules sent 48 to the lead instead of 68, with 1 wrong. No rule on the digits alone can tell those two kinds apart, so a person still has to.

Every code with its result is in `measure/versus-second.json`. To count this try again, check out commit 81cc8a6.

## 2026-12-26 What the 267 new codes say about the rules that stayed

The two sets together are 267 codes from companies the rules of December 24 had never met. So they are also a second, larger run of ours against asking a chatbot.

- Ours, rules of December 24: 53 right, 210 to a person, **4 wrong**.
- Gemini Flash: 136 right, 115 to a person, **16 wrong**.
- Claude Haiku: 122 right, 119 to a person, **26 wrong**.

It is the same picture as on the 136: far fewer wrong dates, and fewer right ones. These codes are harder. 48 are lot numbers with no date in them and 34 give a day and no year, and for those the right answer is mostly to ask. On the 185 where the source says what the code means, ours gave 53 right dates, 132 to a person and none wrong. Gemini gave 128, 50 and 7, and Haiku 111, 62 and 12.

The answers cost $1.08 in all.

## 2026-12-26 The photo test, changed before the run

No photo has gone to a model yet, and the one who wrote the code has not seen the photos. The plan above said the photos would be read with the new code rules. Those failed, so they are out of the photo path too. What is left to test is the other half of the work, which is about plain dates and not codes:

- a printed date is found inside a longer line, such as `BEST BY 03/27/27 LOT 25127`
- more words are known, such as `USE THRU`, `MADE ON` and `EXP03/27/27` with no space
- Canada's two letter months, and dates with the year first
- one look that missed the words "best by" no longer counts as a disagreement when the date is the same

On all 477 codes above this adds 6 right dates and no wrong one next to the rules of December 24.

**It goes live only if all three hold**, on photos from FDA notices read once: at most 1 in 20 gets a wrong date, at least half get the right one, and it gives no more wrong dates than the code of December 24 on the same saved replies.

**How the photos were gathered**, written before the run. 154 notices were opened on fda.gov, one page or photo every 30 seconds as the site asks. FDA's own archive of older notices, kept at archive-it.org, gave 85 more from 2012 to 2014, one request every 25 seconds. fda.gov refused some full size photos. The smaller copy that the notice page itself shows was used for those. A reader that has not seen the code picked the photos and wrote down the true dates. The one who wrote the code has not seen them. One slip: while the second set of codes was being collected, about 100 fda.gov pages were fetched faster than the site asks. That was stopped, and it had nothing to do with the photos.

Each photo is turned into a JPEG of at most 1600 pixels first, as the page does. Every reply is saved as it comes. If the run is cut off, only photos with no saved answer are asked.

**The list, added before the run:** 40 photos from 31 notices, out of 121 looked at. 21 of the packs show a day-of-year code. All 40 also show a plain date, so this tests photos of US packs with such codes on them, and not a code standing alone. Of the 81 left out, 50 showed no stamp, 16 had a date the notice does not give, 8 could not be read by a person, and 7 were label drawings, repeats or over two a notice. For 7 the notice gives a range of dates that the stamp falls in. In 2 the notice repeats figures that could be read two ways, and the US reading was taken. In 2 the company had typed the date beside the pack.

## 2026-12-26 The photo test: the results

Run once. All 40 photos got all four answers, 160 replies, none missing. In order: right with one date, right beside other dates, to a person, wrong.

- Ours: 25, 10, 5, **0 wrong**.
- The code of December 24 on the same saved replies: 17, 5, 18, **0 wrong**.
- Gemini 2.5 Flash alone: 34, 3, 1, **2 wrong**.
- Gemini 3.6 Flash alone: 28, 11, 0, **1 wrong**.

On the 21 packs with a day-of-year code: ours 12, 4, 5, 0. Gemini 2.5 alone 18, 1, 1, 1. Gemini 3.6 alone 16, 4, 0, 1.

**All three marks hold**: 0 of 40 wrong where 1 in 20 was allowed, 35 right where 20 were needed, and no more wrong dates than before. So the plain date part goes live. The code rules stay out.

What it does not say:

- The models alone got more dates right, 37 and 39 against 35. 0 wrong against 2 and 1 is too small a gap to call a win on 40 photos.
- Every pack shows a plain date too. A photo where a code like `4193` is the only stamp is still untested.
- The true dates were taken from the notices by an AI reader, twice. No person has checked the list yet.

The replies are in `measure/notice-photos-replies.json`, the results in `measure/notice-photos-results.json`, and `node measure/notices.mjs --score` counts them again.

The same code change gives 12 right, 8 to a person and 0 wrong on the 20 Wikimedia photos, where December 24 had 9, 11 and 0. Those 20 were looked at while the code was written, so the December 24 count stays the result. On the 136 codes it is 63 to a person and 2 wrong, where December 24 had 67 and 2, for the same reason.
