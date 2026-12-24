# Sort Table

For food pantry volunteers: enter the date stamp on a donated item and get keep, check, toss or ask the lead, with the chart line that decided it.

Pantry volunteers bin good food because date stamps are hard to read and "best by" gets treated as "expired". Sort Table works out the real date from the stamp, including day-of-year codes like `4193`, and applies a published food bank shelf-life chart.

## What runs today

- **The date decoder.** Plain TypeScript, no AI. It returns every date a stamp could mean and never guesses. The rules are in [docs/DECODER_SPEC.md](docs/DECODER_SPEC.md).
- **The verdict.** One chart line plus the decoded dates gives KEEP, CHECK, TOSS or ASK THE LEAD. If a stamp could mean two dates with different answers, it goes to the lead.
- **One published chart.** [charts/arkansas-foodbank.json](charts/arkansas-foodbank.json) is copied line by line from the [Arkansas Foodbank donation guidelines](https://arkansasfoodbank.org/wp-content/uploads/2025/07/Donation-Guidelines-Arkansas-Foodbank-7.25.pdf). Charts are data files, so adding one needs no code change.
- **One screen.** Type the stamp, pick the food type, see what was read, what code worked out and which chart line applied.
- **Possible recall lookup.** Brand and product words are searched in openFDA food enforcement data. That data is updated weekly, so the screen only ever says "possible match" or "no match in this data". It never says an item is clear.
- **A tally** of items kept past their printed date, stored on the phone.

## Not built yet

- Reading the stamp from a photo. The screen says so, and the stamp is typed by hand for now. `spike/gemini.mjs` is the test that decides whether photo reading is good enough to build.
- A second chart, a shared tally and a proof page with measured read accuracy.

Sort Table says what the named chart allows. It does not say food is safe.

## Run it

Needs Node 24.

```sh
npm install
npm test          # decoder and verdict tests
npm run dev       # the screen at http://localhost:3000
```

Try `http://localhost:3000/?stamp=4193&food=can-low-acid`.

```sh
npm run spike:openfda   # one live openFDA lookup, no key
npm run spike:gemini    # photo read test, needs GEMINI_API_KEY and photos in spike/photos/
```

Live runs are recorded in [docs/PROOF.md](docs/PROOF.md).
