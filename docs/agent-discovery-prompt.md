# Weekly Major Catalyst Discovery Prompt

Use this prompt for a weekly scheduled agent run (recommended: Sunday evening) to discover major **non-standard** US & China policy and crypto regulatory catalysts for the next 30 days and merge them into `src/data/agent-events.json`.

## Instructions

1. **Read existing events first (mandatory deduplication)**:
   - Read `src/data/standard-events.json` and `src/data/agent-events.json`.
   - Do **not** add standard recurring macro prints (US/CN FOMC, CPI, NFP, PCE, GDP, PMI, LPR, US equity holidays) or watchlist mega-cap earnings — those are handled automatically by `scripts/sync-standard.mjs`.
   - Do **not** duplicate any event already present on the same date with the same topic.

2. **Search for genuinely new high-impact catalysts in the next 30 days**:
   - **US Politics & Trade (`category: "politics"`)**: federal budget / shutdown deadlines, major tariff effective dates, State of the Union, major Treasury/White House policy announcements, Supreme Court major economic rulings.
   - **China Major Policy (`category: "politics"`)**: Politburo economic meetings (政治局经济会议), Central Economic Work Conference (中央经济工作会议), Two Sessions (全国两会), major State Council / PBOC / MOF / NDRC press conferences (国新办/央行/财政部重磅发布会) with confirmed dates.
   - **Crypto Regulation & Market Structure (`category: "politics"`)**: Senate Banking / House Financial Services digital-asset hearings, SEC / CFTC final ETF or market-structure deadlines, major stablecoin legislation votes.
   - Only include events with a **concrete confirmed date** and a **credible public source URL** (`sourceUrl`). If no genuinely new events exist, make no file changes and exit cleanly.

3. **Schema for each new item in `src/data/agent-events.json`**:
   ```json
   {
     "id": "agent-YYYY-MM-DD-short-slug",
     "date": "YYYY-MM-DD",
     "isoTime": "YYYY-MM-DDTHH:MM:SSZ",
     "category": "politics",
     "shortTag": "4-6 char Chinese tag",
     "mobileTag": "2 char Chinese tag",
     "title": "Concise objective Chinese title",
     "timeDisplay": "YYYY/MM/DD · ET HH:MM (北京 HH:MM)",
     "countdownHint": "Short actionable hint",
     "priority": "high",
     "summary": "1-sentence objective summary in Simplified Chinese.",
     "usNote": "美股：concise sector/index impact note.",
     "cryptoNote": "加密：concise BTC/ETH/altcoin risk note.",
     "source": "agent",
     "sourceUrl": "https://..."
   }
   ```

4. **Tone & Verification**:
   - Keep tone calm, objective, and actionable (no sensationalist hype).
   - Update `updatedAt` in `src/data/agent-events.json` to today's `YYYY-MM-DD` (Asia/Shanghai).
   - Run `npm run build` to verify TypeScript and Vite build pass before committing.
