# Sort Table

For food pantry volunteers: photograph or type the date stamp on a donated item and get keep, check, toss or ask the lead, with the reason under it.

Live: https://anudeepb.tech/hackathon/forgehacks

A can says `4193`. A volunteer does not know what that means, so a good can goes in the bin. It means year 4, day 193: packed July 11, 2024. The Arkansas Foodbank chart allows 3 years for that kind of can. A 2014 can has the same code, so the page asks about the can before it says keep.

![The can says 4193. It gets binned, then the table works out the date and the chart keeps it](docs/media/sort.gif)

This file describes only what runs today.

**Any doubt becomes "ask the lead".** A wrong keep is the worst thing this can do.

## The AI reads, a person confirms, code decides

![Two AI models read a real can stamped 21-09-2014. A person confirms it and it says toss. On the next lid the models disagree, and it says ask the lead](docs/media/read.gif)

**See it read a photo** on the page plays three recorded runs, with or without a key: a real can, a real lid the two models disagree on, and a drawn can. The readings are the saved replies from December 24, 2026, word for word, in [measure/real-photos.json](measure/real-photos.json) and [measure/drawn-can.json](measure/drawn-can.json). The comparison, the question and the verdict run in your browser. The replies for the two real photos were saved without the AI's pick of the food, so the food line there is set by hand, and the page says so.

With a Gemini key on the server there is also a button for your own photo. Then:

1. The photo goes to two different Gemini models, `gemini-2.5-flash` and `gemini-3.6-flash`. Each copies every printed line, writes `?` for any character it cannot see, and picks the food's line from the chart. It may only pick a line that exists.
2. [`pickStamp`](lib/stamp.ts) picks the line that counts. A best by date wins over a lot code. One `?`, or a second date it cannot read, stops everything.
3. [`compare`](lib/reader.ts) checks that both looks give the same date. The rest of the text may differ. If the dates differ, the item goes to the lead.
4. A person confirms the stamp and the food line. The food decides the limit, and the AI's pick of it has not been tested.
5. [`decodeStamp`](lib/decode.ts) returns every date the stamp could mean in the formats it knows. [`orders.ts`](lib/orders.ts) lists other orders that makers have used for the same digits.
6. [`judge`](lib/verdict.ts) applies the chart line. [`decide`](lib/decide.ts) adds the look at the pack and the recall check.

Steps 2, 3, 5 and 6 are plain code with no AI. The rules, and which of them are mine and not the food bank's, are in [docs/DECODER_SPEC.md](docs/DECODER_SPEC.md).

## The test on photos: 40 US packs

| | Right date | To a person | Wrong date |
|---|---|---|---|
| **Sort Table** | 35 | 5 | 0 |
| Gemini 2.5 Flash alone | 37 | 1 | 2 |
| Gemini 3.6 Flash alone | 39 | 0 | 1 |

The photos come from 31 recall notices the FDA published. The photo shows the stamp, and the notice says the true date in words. Each was read once, and the mark to pass was committed first. Of the 35 right, 10 are shown beside another date the digits could mean, such as day first.

The code of December 24 sent 18 of the 40 to a person, from the same readings. It now finds a plain date in a line like `BEST BY 03/27/27 LOT 25127`, so 5 go.

21 of the packs show a day-of-year code, always beside a plain date. A photo of a code on its own, like `4193`, is still to be tested.

## The test on codes: 136, then 267 more

**136 date codes from 113 makers**, December 24, each published with its meaning, mostly in FDA recall notices:

| | All 136 | The 87 kept back |
|---|---|---|
| Right, one date | 51 | 31 |
| Right, shown beside other dates | 10 | 9 |
| Right, and the source's own date is a day off | 6 | 5 |
| Sent to the lead | 67 | 42 |
| Wrong | 2 | 0 |

Each code was read as of the day its source was published. A code from 2014 read today looks like one from 2024, because one digit for the year comes round every ten years. So the same 136 were also run as if found today on canned corn: 5 were keep, none of them too old. 12 asked for a look first, and 7 of those are too old to keep. An earlier version said keep for all 7.

**The first 20 photos**, December 24, were taken by strangers and shared on Wikimedia Commons. 3 right with one date, 6 right beside other dates, 11 sent to the lead, 0 wrong. It is a small test, mostly packs from outside the US, with no day-of-year code in it.

**Against asking a chatbot**, on the same 136 codes and by the same rule: ours gave 2 wrong dates, Gemini Flash 9 and Claude Haiku 13. The chatbots also got more dates right (87 and 83, ours 67), because ours sends 67 to a person and they send 40. The question and the scoring were committed before the run. `node measure/chatbot.mjs --score` counts the saved answers again.

![Wrong dates out of 136 codes: Sort Table 2, Gemini Flash 9, Claude Haiku 13. Sort Table sends 67 codes to a person, the chatbots 40](docs/media/ours-vs-theirs.png)

**On 267 new codes**, collected two days later from companies it had never met, the rules of December 24 gave 4 wrong dates, Gemini Flash 16 and Claude Haiku 26. On the 185 where the source says what the code means it was 0, 7 and 12. What ours gives up is the same as before: it got 53 dates right and sent 210 codes to a person. Gemini got 136 right and Claude 122. 48 of the 267 are lot numbers with no date in them.

![Wrong dates out of 267 new codes: Sort Table 4, Gemini Flash 16, Claude Haiku 26](docs/media/new-codes.png)

**Two tries at sending fewer to a person did not pass.** Rules for codes with letters and batch numbers around them would have sent 169 of the 267 to a person, not 210. They also gave 11 wrong dates, not 4, because lot numbers look like dates by chance. The mark set before each run allowed 1 more. So those rules are not in the app.

Two models can still agree on a wrong number. On 32 drawings made for a test they did that twice.

Every code and photo is on the page [/how-often-wrong](https://anudeepb.tech/hackathon/forgehacks/how-often-wrong). How the tests were made, and what they do not show, is in [docs/PROOF.md](docs/PROOF.md).

## What else is on the page

- **Five typed example items** to sort by hand. They are examples and never count in the tally.
- **Recall lookup.** The brand is searched in openFDA food enforcement data, which is updated weekly. Any match turns the answer into ask the lead. No match never clears an item, and meat and poultry recalls are kept by the USDA, not there. Baby food and formula get no keep until the check is done.
- **A printout for people with no phone.** `/print` makes two pages from the same chart. One is a sheet for the sort table with the oldest best by date to keep this week. The other is a shelf sign in English and Spanish, so the family who takes the food home keeps it too. A native speaker has not checked the Spanish yet.
- **A tally** of items kept past their printed date, counted on the phone.

The chart is [charts/arkansas-foodbank.json](charts/arkansas-foodbank.json), copied line by line from the [Arkansas Foodbank donation guidelines](https://arkansasfoodbank.org/wp-content/uploads/2025/07/Donation-Guidelines-Arkansas-Foodbank-7.25.pdf). A chart is a data file, so another food bank's chart needs no code change.

## Not done yet

- No pantry has used it yet.
- No test on a photo where a code like `4193` is the only stamp.
- Codes with letters in them mostly go to the lead. Each maker has its own.
- A plain lot number can look like a date code, and a maker can use an order nobody has published.
- Only one chart, and the tally is not shared between phones.

Sort Table says what the named chart allows. It does not say food is safe, and it does not look at dents or rust.

## Run it

Needs Node 24. No key and no account are needed for these steps.

```sh
npm install
npm test          # decoder, verdict, reader and printout tests, no network
npm run measure   # the 136 published codes, read in their own year and read today
npm run dev       # the page at http://localhost:3000
```

Open `http://localhost:3000/?stamp=4193&food=can-low-acid` for the typed path.

## Turn on the photo read

The photo button shows only when the server has a Gemini key. With no key it is left out, and `POST /api/read` answers HTTP 503 and says it is not connected.

1. Make a key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `.env.example` to `.env.local` and put the key after `GEMINI_API_KEY=`. Git ignores this file.
3. Start `npm run dev` again.

Each photo is two Gemini calls. One visitor gets 20 photos in 10 minutes. `GEMINI_MODEL` and `GEMINI_MODEL_2` swap the models.

```sh
node measure/notices.mjs --score    # counts the 40 photos again from the saved replies, no key
npm run photos spike/photos   # two paid calls a photo. Tests the read on your own photos, see spike/photos/README.md
```

## Who made what

One student made this, alone, during the ForgeHacks week. Claude Code, an AI coding assistant, wrote most of the code and dug the 136 test codes out of FDA notices. I picked the problem and had the last word on the rules. The parts made by others: Next.js, React, matter-js, the open fonts Martian Mono and Atkinson Hyperlegible, the openFDA data, the Arkansas Foodbank chart and the Wikimedia Commons photos linked in [measure/real-photos.json](measure/real-photos.json).

Two of those photos are in this repo, cropped and resized, under their own licenses: `public/recorded/condensed-milk-can.jpg` is by [Davebhanlds](https://commons.wikimedia.org/wiki/File:HK_food_drink_Longevity_brand_Sweetened_Milk_Mar-2014_best_use_date_a.jpg), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), and `public/recorded/can-lid.jpg` is by [Gaurav Dhwaj Khadka](https://commons.wikimedia.org/wiki/File:Manufacture_Date_and_Expiration_Date.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
