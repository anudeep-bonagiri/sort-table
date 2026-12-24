# Your own stamp photos

Put real phone photos of date stamps here and list what each one says in `truth.json`:

```json
{ "can1.jpg": "4193", "pasta.jpg": "BEST BY 12/22/2026" }
```

Then run `npm run photos spike/photos`. It needs GEMINI_API_KEY in `.env.local`. Git ignores the photos.
