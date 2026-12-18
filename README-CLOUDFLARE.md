# Cloudflare deployment notes

This repository is adapted for Cloudflare Workers + Workers Static Assets + D1.

## Workers Builds settings
- Build command: `npm run build`
- Deploy command: `npm run deploy`
- Production branch: `main`

## Required Worker secrets / variables
- `JWT_SECRET`: a long random secret (Worker secret; never commit it).
- `TWELVEDATA_API_KEY`: Twelve Data API key (Worker secret; never commit it).
- `GOOGLE_CLIENT_ID`: Google OAuth Web Client ID (Worker variable/secret).

## Frontend build variable
- `VITE_GOOGLE_CLIENT_ID`: same Google OAuth Web Client ID, configured as a Workers Builds environment variable so Vite embeds it at build time.

## Database
The D1 binding is `DB`; the initial schema is in `migrations/0001_initial.sql`.
The database was provisioned in the connected Cloudflare account.

## Academic methodology
Signals remain rule-based SMA(20), SMA(50), RSI(14), and MACD(12,26,9), not a trained machine-learning model. Confidence remains a heuristic score, not a probability. Backtesting excludes spread, slippage, fees, latency and position sizing.
