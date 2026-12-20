# SahiDaam

**Sell where you take home more.** SahiDaam tells a small farmer which mandi leaves them with the most money after transport, not just which one has the highest price.

Say or type "20 quintals tomato near Madanapalle". SahiDaam gets the latest government mandi prices, subtracts the cost of getting there, and answers in plain English, on screen and out loud.

**Try it: https://sahidaam-sepia.vercel.app**

Built solo for the Adaptics Open Innovation Hackathon (MnM), 2026.

## How it decides

1. Get mandi prices from Agmarknet through [data.gov.in](https://data.gov.in): today's, and up to 3 days back for mandis that haven't reported yet.
2. Take one price per mandi: the median across the varieties it reported that day.
3. Estimate road distance (straight line × 1.3) and keep mandis within 100 km.
4. Take home = price × quantity − distance × transport cost per km.
5. Recommend the best mandi only if it pays at least ₹300 more than the nearest one.

**Numbers come from code, never from AI.** Claude Haiku 5.5 reads free text and words the answer. A sentence containing a number the code didn't calculate is replaced by a fixed one. Without an AI key, simple rules and fixed sentences are used instead.

If the live feed is down, slow or empty, the app uses `data/snapshot.json` and shows the date of those prices.

## Limits

- Tomato, onion and potato, in Andhra Pradesh, Karnataka and Tamil Nadu. English only.
- Prices are averages for the day; what a farmer gets depends on quality and variety.
- Tamil Nadu's Uzhavar Sandhai farmers' markets are left out, because their retail prices would mislead a farmer with a full load.
- Distances are estimates. Mandi fees, loading and spoilage are not counted.
- Voice input needs a browser with speech recognition, such as Chrome. Typing works everywhere.

## Run it

```bash
npm install
cp .env.example .env.local   # then add your keys
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run probe` | Shows what the live feed reports now |
| `npm run geocode` | Adds coordinates for new mandis |
| `npm run snapshot` | Refreshes the saved fallback prices |

Stack: Next.js, TypeScript, Tailwind CSS, Vitest. Prices: Agmarknet, data.gov.in. Places: © OpenStreetMap contributors.
