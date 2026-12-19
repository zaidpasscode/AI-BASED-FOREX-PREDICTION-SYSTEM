# AI Based Forex Trading Signals Prediction System

A responsive React dashboard and Express API for a final-year academic project. It includes account registration/login, SQLite persistence, genuine five-minute Forex and Gold candle retrieval through BiQuote (no API key required), a live-updating price chart, and an explainable technical signal engine.

## Features
- Email/password registration and login; passwords hashed with bcrypt.
- SQLite user database and JWT-protected API.
- Five-minute candles for supported Forex pairs and Gold (XAU/USD) from BiQuote. Stocks, crypto and indices are intentionally excluded.
- BUY / SELL / HOLD technical signals based on SMA(20), SMA(50), Wilder RSI(14), and MACD(12,26,9) confirmation.
- Confidence is a capped heuristic confluence score, not a statistically calibrated probability. Repeated refreshes of the same five-minute candle are deduplicated in signal history.
- Forward outcome evaluation: BUY/SELL signals are checked against the actual close three five-minute candles later (15-minute horizon), with directional return and WIN/LOSS/BREAKEVEN recorded. HOLD/WAIT are excluded from the win-rate denominator.
- Responsive dark navy/black and gold interface.

## Run locally
1. Install Node.js 22.13 or newer (the backend uses the built-in `node:sqlite` module).
2. Copy `.env.example` to `.env` and set a strong `JWT_SECRET`.
3. The deployed Cloudflare Worker retrieves market candles from BiQuote; no market-data API key is required.
4. Run `npm install`.
5. Run `npm run dev`; open the Vite URL printed in the terminal.

For production: `npm run build` then `npm start`. Configure environment variables and persistent disk storage on your host.

## Google sign-in
The API verifies Google ID tokens at `POST /api/auth/google`. Set `GOOGLE_CLIENT_ID` to a Google OAuth Web client ID and implement a Google Identity Services button on the client using that same client ID. Do not commit OAuth secrets or API keys.

## Market data and academic integrity
No market values are fabricated. If BiQuote is unavailable or does not return enough valid candles, the API returns an error rather than inventing prices. The prediction engine is an explainable technical-indicator rules engine, not a trained machine-learning model. It requires at least 60 valid candles and returns HOLD when trend and momentum filters disagree. Unit tests cover insufficient history, invalid prices, and rising/falling series. Its confidence score is heuristic and should not be presented as a probability of profit. The live forward evaluator is an observational paper-evaluation measure, not a historical backtest. It does not include bid/ask spread, slippage, execution latency, transaction costs, or risk sizing. A win rate is shown only after outcomes have matured; it is not a guarantee of future performance.

## API
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me` (Bearer token)
- `GET /api/market?symbol=EURUSD` (Bearer token; use six-letter provider symbols such as EURUSD or XAUUSD)
- `GET /api/signals/history?symbol=EUR/USD` (Bearer token; latest 100 saved records and 15-minute outcome statistics)

## Important
Educational decision-support software only. Signals are not financial advice and do not guarantee future market movements.

## Historical backtesting

The authenticated `GET /api/backtest?symbol=EUR/USD` endpoint retrieves up to 500 genuine five-minute candles from BiQuote and runs the same SMA(20), SMA(50), RSI(14), and MACD rule engine over historical prefixes. Each signal is evaluated against the close three candles (15 minutes) later. The response includes trade count, wins/losses/breakeven, win rate, profit factor, compounded net return, maximum drawdown, and individual simulated trades.

This is a historical simulation, not an executed-trading record or a trained machine-learning model. It excludes spread, slippage, fees, latency, and position sizing. Signals can overlap, so the reported compounded return is a research metric rather than a portfolio-equity forecast. Results depend on the available provider history and should not be treated as a guarantee of future performance.


### Google OAuth environment configuration

Create a **Web application** OAuth client in Google Cloud and configure the deployed website's exact origin under Authorized JavaScript origins. The current Google Identity Services integration uses a JavaScript callback, so an Authorized redirect URI is not required. Set both `GOOGLE_CLIENT_ID` (backend runtime) and `VITE_GOOGLE_CLIENT_ID` (frontend build environment) to the same Web Client ID. The frontend variable must be present when the production frontend is built; rebuild and redeploy after changing it. Keep credentials and private secrets out of Git. While the OAuth consent screen is in Testing mode, only accounts added as test users can sign in. See Google's [Sign in with Google setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
