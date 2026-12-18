# Cloudflare deployment notes

This repository uses the Cloudflare Vite plugin v2, Cloudflare CLI (`cf`), Workers Static Assets, and D1.

## Workers Builds settings
- Build command: `npm run build`
- Deploy command: `npm run deploy`
- Production branch: `main`

The deploy command uses `cf deploy`. Do not use `wrangler deploy` with the Vite plugin v2 build output.

## Required Worker secrets
Set these in the Worker settings before deployment. Never commit their values:
- `JWT_SECRET`: a long, random secret.
- `TWELVEDATA_API_KEY`: your Twelve Data API key.
- `GOOGLE_CLIENT_ID`: the Google OAuth Web Client ID.

## Frontend build variable
Set `VITE_GOOGLE_CLIENT_ID` as a Workers Builds environment variable using the same Google OAuth Web Client ID. Vite embeds this value at build time.

## D1 database
- Binding: `DB`
- Database: `ai-forex-prediction-db`
- Database ID: `fb5d6e90-478b-4b2f-afa8-b9ce8c50c4f1`
- Initial schema: `migrations/0001_initial.sql`

Before the first production deployment, apply the migration to the remote D1 database with the Cloudflare CLI:
```sh
cf d1 migrations apply fb5d6e90-478b-4b2f-afa8-b9ce8c50c4f1
```
This is a one-time database setup step; later migrations should be applied as they are added.

## Academic methodology
Signals use rule-based SMA(20), SMA(50), RSI(14), and MACD(12,26,9), not a trained machine-learning model. Confidence is a heuristic score, not a probability. Backtesting excludes spread, slippage, fees, latency, and position sizing.
