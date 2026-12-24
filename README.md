# Sort Table

For food pantry volunteers: photograph or type the date stamp on a donated item and get keep, check, toss or ask the lead, with the chart line that decided it.

Live: https://anudeepb.tech/hackathon/forgehacks

A can says `4193`. A volunteer does not know what that means, so a good can goes in the bin. It means year 4, day 193: packed July 11, 2024. The Arkansas Foodbank chart allows 3 years for that kind of can.

![The can says 4193. It gets binned, then the table works out the date and the chart keeps it](docs/media/sort.gif)

This file describes only what runs today.

## The AI copies, the code decides

![Two AI models read a drawn can. They match and it says keep. With glare on the stamp both write a question mark and it says ask the lead](docs/media/photo.gif)

1. The photo goes to two different Gemini models, `gemini-2.5-flash` and `gemini-3.6-flash`. Each copies every printed line, writes `?` for any character it cannot see, and picks the food's line from the chart. It may only pick a line that exists.
2. [`pickStamp`](lib/stamp.ts) picks the line that counts. A best by date wins over a lot code. One `?` stops everything.
3. [`compare`](lib/reader.ts) checks that the two looks match. If they do not, the item goes to the lead.
4. [`decodeStamp`](lib/decode.ts) returns every date the stamp could mean. It is plain code with no AI and no network.
5. [`judge`](lib/verdict.ts) applies one line of a published food bank chart. If two possible dates give two answers, it says ask the lead.

The rules are written down in [docs/DECODER_SPEC.md](docs/DECODER_SPEC.md).

## How often is it wrong?

- **136 date codes from 113 makers**, each published with its meaning, mostly in FDA recall notices: 69 right, 65 sent to the lead, 2 wrong. 87 of them were kept back while the decoder was improved. It gave a date for 46 of those and got none wrong.
- **20 photos of real packages**, taken by strangers and shared on Wikimedia Commons: 11 right, 9 sent to the lead, 0 wrong. It is a small test, mostly packs from outside the US, with no day-of-year code in it.

Every code and photo is on the page [/how-often-wrong](https://anudeepb.tech/hackathon/forgehacks/how-often-wrong). How the tests were made, and what they do not show, is in [docs/PROOF.md](docs/PROOF.md).

## What else is on the page

- **Five typed example items** to sort by hand. They are examples and never count in the tally.
- **Possible recall lookup.** Brand and product words are searched in openFDA food enforcement data, which is updated weekly. The screen only says "possible match" or "no match in this data". It never says an item is clear.
- **A printout for people with no phone.** `/print` makes two pages from the same chart. One is a sheet for the sort table with the oldest best by date to keep this week. The other is a shelf sign in English and Spanish, so the family who takes the food home keeps it too. A native speaker has not checked the Spanish yet.
- **A tally** of items kept past their printed date, counted on the phone.

The chart is [charts/arkansas-foodbank.json](charts/arkansas-foodbank.json), copied line by line from the [Arkansas Foodbank donation guidelines](https://arkansasfoodbank.org/wp-content/uploads/2025/07/Donation-Guidelines-Arkansas-Foodbank-7.25.pdf). A chart is a data file, so another food bank's chart needs no code change.

## Not done yet

- No pantry has used it yet.
- No test on photos of US cans with day-of-year codes.
- Codes with letters in them mostly go to the lead. Each maker has its own.
- Only one chart, and the tally is not shared between phones.

Sort Table says what the named chart allows. It does not say food is safe, and it does not look at dents or rust.

## Run it

Needs Node 24. No key and no account are needed for these steps.

```sh
npm install
npm test          # decoder, verdict, reader and printout tests, no network
npm run measure   # the decoder on the 136 published codes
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
npm run photos spike/photos   # tests the read on your own photos, see spike/photos/README.md
```

## Who made what

One student made this, alone, during the ForgeHacks week. I built it with Claude Code, an AI coding assistant, from my own idea and choices. The parts made by others: Next.js, React, matter-js, the open fonts Martian Mono and Atkinson Hyperlegible, the openFDA data, the Arkansas Foodbank chart and the Wikimedia Commons photos linked in [measure/real-photos.json](measure/real-photos.json).
