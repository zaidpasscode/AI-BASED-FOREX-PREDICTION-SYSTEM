# Architecture and integration plan

## Broker portability

The Expert Advisor uses the MT5 terminal's active account and symbol. A broker is supported when it provides an MT5 account and the selected instrument is available in that account. Symbol names, suffixes, contract sizes, volume steps, minimum stops, execution modes, trading sessions, and commissions differ by broker. These must be discovered from the connected terminal and validated per symbol; do not assume EURUSD or XAUUSD naming is identical everywhere.

Each broker/account should have a separate profile and independent risk limits. Never store account passwords in source code or browser storage.

## AI ensemble design

The AI service will eventually expose versioned, timestamped predictions with:
- broker-independent instrument identity plus broker-specific symbol mapping;
- timeframe and source-candle timestamp;
- direction: BUY, SELL, or HOLD;
- model/version identifiers and feature provenance;
- calibrated confidence only after calibration testing;
- proposed entry/stop/target and expiry;
- maximum permitted risk and reason codes.

Candidate models:
1. Deterministic technical baseline (EMA/RSI/MACD/ATR).
2. Classical ML (e.g. gradient-boosted trees) with chronological validation.
3. Sequence model experiments (e.g. LSTM/temporal convolution) only if enough quality data exists.
4. News sentiment only with a licensed, timestamped source and stale-news controls.
5. Reinforcement learning remains offline research; it must not send live orders.

The ensemble must be compared against simple baselines and a no-trade strategy. Use walk-forward evaluation, leakage prevention, realistic spread/commission/slippage, and out-of-sample periods.

## Execution safety

- EA independently validates every instruction; the AI service cannot bypass the risk governor.
- Reject stale, duplicate, malformed, out-of-session, or out-of-range signals.
- Enforce maximum risk per trade, daily loss, drawdown, exposure, spread, and open-position limits.
- Require broker stop-distance and volume-step validation.
- Fail closed on network loss: no new orders without a fresh valid instruction.
- Provide a local kill switch and a server-side pause flag.
- Record every signal, rejection, order request, broker response, and position change.
- Use demo accounts for all initial integration and forward tests.

## Android and PC

The Android app is a monitoring/control client. The EA executes in MT5 desktop on Windows or a compatible Windows VPS. A GitHub repository stores source and CI workflows; GitHub is not a persistent trading host and does not itself connect to a broker terminal.
