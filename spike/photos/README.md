# Stamp photos for the spike

Put real phone photos of date stamps here and list the true stamp text for each in `truth.json`:

```json
{ "can1.jpg": "4193", "pasta.jpg": "BEST BY 12/22/2026" }
```

Then run `node --env-file=.env.local spike/gemini.mjs`.
