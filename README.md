# Property Tax Saathi

A voice-first helper for paying municipal property tax in **Mumbai, Delhi and Bengaluru**.

- Ask questions by voice or text in English, Hindi, Marathi, Kannada or Hinglish. Claude answers only from the checked city rules.
- Estimate yearly tax: Delhi (MCD Unit Area System), Bengaluru (GBA/BBMP UAV formula), Mumbai (500 sq ft exemption check).
- Late-payment penalty calculator.
- Read an old tax receipt from a photo (property ID, year, amount, dues).
- Payment steps and document checklists, with links to the official portals.

It is an independent helper, not a government site. It never takes payments, and the official portal is always final.

## Project layout

```
index.html        The app (plain HTML, CSS, JS; no build step)
lib/cities.js     City rules for FY 2026-27, shared by the page and the API
lib/claude.js     Claude API call and prompts (server side)
api/ask.js        POST /api/ask      {city, lang, question} -> {text}
api/receipt.js    POST /api/receipt  {city, lang, image(base64 JPEG)} -> {text}
```

## Deploy on Vercel

1. Create a new GitHub repo (keep it separate from Yojana Saathi) and push these files.
2. On vercel.com: **Add New → Project → Import** the repo. No framework, no build command.
3. In **Settings → Environment Variables**, add `ANTHROPIC_API_KEY` (from console.anthropic.com).
4. Deploy. Open the URL on your phone.

Run locally with `npx vercel dev` after putting your key in `.env.local` (see `.env.example`).

## Keeping the rules current

All dates, rates and rebates live in `lib/cities.js`. Each year (around April) check:

- Delhi: mcdonline.nic.in (rebate %, deadline, concessions)
- Bengaluru: bbmptax.karnataka.gov.in (rebate deadline, any UAV revision)
- Mumbai: ptaxportal.mcgm.gov.in (700 sq ft exemption status, due dates)

Then update `rebate.until`, the `text` lines and `extra` notes. The page and Claude's answers pick up the change automatically.

## Before going public

- Add rate limiting on `/api/*` (for example Vercel Firewall rules or Upstash Ratelimit) so nobody can run up your API bill.
- Set a monthly spend limit in the Anthropic console.
- Voice input uses the browser's speech recognition (best in Chrome on Android); read-aloud uses the phone's installed voices.

## Ideas for next versions

- More cities (Pune, Hyderabad, Chennai) by adding entries to `lib/cities.js`.
- WhatsApp version using the same `/api/ask` endpoint.
- Merge into Yojana Saathi as a "Civic payments" module.
