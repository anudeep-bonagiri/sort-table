# Sort Table

For food pantry volunteers: enter the date stamp on a donated item and get keep, check, toss or ask the lead, with the chart line that decided it.

Pantry volunteers bin good food because date stamps are hard to read and "best by" gets treated as "expired". Sort Table works out the real date from the stamp, including day-of-year codes like `4193`, and applies a published food bank shelf-life chart.

## What runs today

- **The date decoder.** Plain TypeScript, no AI. It returns every date a stamp could mean and never guesses. The rules are in [docs/DECODER_SPEC.md](docs/DECODER_SPEC.md).
- **The verdict.** One chart line plus the decoded dates gives KEEP, CHECK, TOSS or ASK THE LEAD. If a stamp could mean two dates with different answers, it goes to the lead.
- **One published chart.** [charts/arkansas-foodbank.json](charts/arkansas-foodbank.json) is copied line by line from the [Arkansas Foodbank donation guidelines](https://arkansasfoodbank.org/wp-content/uploads/2025/07/Donation-Guidelines-Arkansas-Foodbank-7.25.pdf). Charts are data files, so adding one needs no code change.
- **One screen.** Five typed example stamps to sort, then a form: type the stamp, pick the food type, see what was read, what code worked out and which chart line applied.
- **Possible recall lookup.** Brand and product words are searched in openFDA food enforcement data. That data is updated weekly, so the screen only ever says "possible match" or "no match in this data". It never says an item is clear.
- **A printout for people with no phone.** `/print` makes two pages from the same chart file. One is a sheet for the sort table with the oldest best by date to keep this week for each food. The other is a shelf sign in English and Spanish, so the family who takes the food home does not bin it over the date. A test checks that sheet and screen agree for every print day over four years. The Spanish has not been checked by a native speaker yet.
- **A tally** of items kept past their printed date, stored on the phone.
- **The photo read, on the server only.** `POST /api/read` takes one photo, asks Gemini to copy the stamp twice and gives back a stamp only when both reads match. Gemini copies text. It decides nothing. The code is in [lib/reader.ts](lib/reader.ts).

## Why the printout

Keeping a can at the sort table is half the job. In a January 2025 Harris Poll of 2,069 US adults, [88% said they discard food near or past the label date at least occasionally](https://refed.org/articles/confusion-over-food-date-labels-has-grown-according-to-new-national-survey). In a study of 105 food pantries, [volunteers who knew the food was fine still held it back](https://www.ksl.com/article/37827238), because they did not want clients to feel like second-class citizens. Paper covers the dates a person can read. The phone is for the stamps they cannot.

## Not built yet

- A photo button on the page. The stamp is typed by hand for now.
- Any measure of how well Gemini reads stamps. No real stamp photo has been read in this project yet, so [docs/PROOF.md](docs/PROOF.md) has no Gemini run. `spike/gemini.mjs` is the test that decides whether the photo read is good enough to use.
- A second chart, a shared tally and a proof page with measured read accuracy.

Sort Table says what the named chart allows. It does not say food is safe.

## Run it

Needs Node 24. No key and no account are needed for these steps.

```sh
npm install
npm test          # decoder, verdict and reader tests, no network
npm run dev       # the screen at http://localhost:3000
```

Open `http://localhost:3000/?stamp=4193&food=can-low-acid`. Scroll to "Your own stamp". It shows KEEP for a low-acid can stamped `4193`, with the date the code worked out and the chart line.

## With no key

Everything above works with no key. The page says "Photo read: not connected", and `POST /api/read` answers HTTP 503 with the same words. Nothing is faked.

## Add a Gemini key (optional)

The key only turns on the server photo read.

1. Make a key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `.env.example` to `.env.local` in the project folder.
3. In `.env.local`, put the key after `GEMINI_API_KEY=`. This file is ignored by git.
4. Stop `npm run dev` and start it again.

The line on the page changes from "Photo read: not connected" to say the key is set. To send a photo to the route:

```sh
curl -F "photo=@can.jpg" http://localhost:3000/api/read
```

Each photo is two Gemini calls. Set `GEMINI_MODEL` in `.env.local` to use a model other than `gemini-2.5-flash`.

## Other commands

```sh
npm run spike:openfda   # one live openFDA lookup, no key
npm run spike:gemini    # photo read test, needs GEMINI_API_KEY in .env.local and photos in spike/photos/
```

Live runs are recorded in [docs/PROOF.md](docs/PROOF.md).
