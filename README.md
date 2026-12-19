# AI Based Forex Trading Signals Prediction System

A web-based academic project that retrieves Forex and Gold market candles, analyses technical indicators, and presents BUY, SELL, or HOLD signals through a responsive dashboard.

**Production platform:** Cloudflare Workers + Workers Assets + Cloudflare D1  
**Frontend:** React, Vite, Recharts  
**Market data provider:** BiQuote OHLC API  
**Database:** Cloudflare D1

## Project scope

The application supports Forex currency pairs formed from USD, EUR, GBP, JPY, CHF, CAD, AUD, and NZD, plus Gold (XAU/USD). Stocks, cryptocurrencies, and indices are intentionally excluded.

## Main features

- Separate registration and login screens; email/password and Google sign-in.
- Profile editing, compressed profile-picture upload/removal, password change, and sign-out-all-devices.
- Market candles from BiQuote and selectable chart intervals: 1m, 5m, 15m, 30m, 1h, 4h, and 1d.
- BUY / SELL / HOLD analysis, trend, indicator readings, explanation, and heuristic confidence score.
- ATR-based reference trade plan for BUY/SELL signals: entry reference, stop loss, take profit, and 1:2 risk/reward target.
- Signal history, 15-minute forward outcome evaluation, and historical backtesting.
- Personal watchlist and in-app notifications when a BUY/SELL signal is generated for a watched pair while that pair is requested/refreshed.
- User settings for appearance, default pair, and automatic refresh.
- Administrator dashboard with account, signal, and watchlist totals and recent activity.

## System architecture

1. The React single-page application is built with Vite and served as Cloudflare Worker static assets.
2. Requests under `/api/*` are handled by the Worker in `worker/index.js`.
3. The Worker validates user sessions and handles application logic.
4. Cloudflare D1 stores users, signal history, watchlists, notifications, session versions, and profile-picture data.
5. The Worker retrieves OHLC candles from BiQuote and calculates the technical signal.
6. The dashboard presents market data, chart, signal explanation, and saved records.

### Technology stack

| Layer | Technology |
|---|---|
| User interface | React |
| Build tooling | Vite |
| Charting | Recharts |
| API/server | Cloudflare Workers |
| Database | Cloudflare D1 |
| Authentication | bcryptjs password hashing, signed JWT sessions, Google ID-token verification |
| Market data | BiQuote OHLC API |
| Deployment | Cloudflare Workers Builds connected to GitHub |

## Database structure

SQL migration files in `migrations/` define the schema. The production D1 binding is named `DB`.

- `users`: account details, password/Google identity references, session version, and avatar data.
- `signal_history`: signal action, confidence, reference price, trend, RSI, explanation, candle time, and evaluated outcome.
- `watchlist`: each user's saved Forex/Gold symbols.
- `notifications`: in-app signal notifications and read status.

Apply schema changes through new, sequentially numbered migration files and ensure they are applied to the intended D1 database.

## Signal methodology

The current prediction component is an **explainable, rule-based technical analysis engine**, not a trained machine-learning model. It uses:

- SMA (20) and SMA (50).
- RSI (14), using Wilder-style smoothing.
- MACD (12, 26, 9).

BUY and SELL decisions require agreement between trend and momentum conditions. If the conditions do not align, the system returns HOLD. The confidence value is a heuristic score based on indicator confluence; it is **not** a calibrated statistical probability.

The chart interval is user-selectable, but signal generation and backtesting use five-minute candles for a consistent evaluation interval.

### Trade-plan calculations

For BUY/SELL signals, ATR(14) is used to calculate indicative levels. The reference stop distance is 1.5 × ATR and the target distance is 2 × the stop distance (1:2 risk/reward). These levels are based on the latest returned candle close; they are not broker orders or executed trades.

### Performance evaluation and backtesting

- Forward evaluation checks the market close three five-minute candles after a saved BUY/SELL signal (15 minutes).
- Historical backtesting applies the same signal rules to available historical five-minute candles.
- These are observational/simulated research measures, not live trading results.

They do not fully model spread, slippage, commissions, latency, liquidity, or position sizing. Historical signals may overlap. Past results do not guarantee future performance.

## API overview

All endpoints are served under `/api`. Authenticated routes require an `Authorization: Bearer <token>` header.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Email/password sign-in |
| POST | `/api/auth/google` | Verify Google sign-in |
| GET | `/api/auth/me` | Current account |
| PUT | `/api/profile` | Update profile name |
| GET/POST/DELETE | `/api/profile/avatar` | Retrieve, save, or remove avatar |
| POST | `/api/profile/password` | Change password |
| POST | `/api/profile/sessions/revoke` | Revoke active sessions |
| GET/POST/DELETE | `/api/watchlist` | Read, add, or remove pairs |
| GET | `/api/notifications` | Read notifications |
| POST | `/api/notifications/read` | Mark notifications as read |
| GET | `/api/market` | Retrieve candles and calculate signal |
| GET | `/api/signals/history` | Saved signals and forward statistics |
| GET | `/api/backtest` | Historical five-minute simulation |
| GET | `/api/admin/summary` | Administrator statistics |

The market endpoint accepts six-letter provider symbols such as `EURUSD` and `XAUUSD`. Signal-history and backtest endpoints accept slash-form symbols such as `EUR/USD`.

## Cloudflare deployment and configuration

The repository is connected to Cloudflare Workers Builds. A push to the configured production branch triggers the build/deployment pipeline.

The production configuration is in `wrangler.jsonc`:
- Worker entry point: `worker/index.js`.
- Static frontend assets are served by the Worker.
- Cloudflare D1 is bound as `DB`.
- API routes are handled before static-asset fallback.

Configure these values through Cloudflare Worker secrets/environment variables, never hard-code private values in source:

- `JWT_SECRET` — strong private signing secret for application sessions.
- `GOOGLE_CLIENT_ID` — Google OAuth Web Client ID used by the Worker.
- `ADMIN_EMAIL` — account email authorized for the administrator dashboard.
- `VITE_GOOGLE_CLIENT_ID` — same Google OAuth Web Client ID available during the frontend build, where required by the build configuration.

Configure the deployed site's exact JavaScript origin in Google Cloud Console. Never commit credentials, passwords, or private API keys to GitHub.

## Development and maintenance

The production application runs on Cloudflare Workers and D1; it is not an Express server backed by a local SQLite database. Main source locations:

- `src/` — React frontend.
- `worker/index.js` — production Worker API and request handling.
- `server/` — shared indicator, performance, and backtest logic.
- `migrations/` — D1 schema migrations.
- `wrangler.jsonc` — Cloudflare Worker, asset, and D1 configuration.

For production changes, use the repository's configured Cloudflare Workers Builds workflow and verify the resulting build and deployment. For database changes, add a new numbered SQL migration and apply it to the correct D1 database.

## Academic and financial-use disclaimer

This project demonstrates market-data integration, technical-indicator calculations, rule-based signal generation, web application development, authentication, and database-backed features. Although the project title uses “AI-Based,” the current prediction component is a deterministic technical-indicator rules engine, not a trained neural network or machine-learning model. Its confidence score must not be represented as a probability of profit.

The application is for educational and informational purposes only. It does not connect to a broker, execute trades, or guarantee profitable results. Its signals are not financial advice.
