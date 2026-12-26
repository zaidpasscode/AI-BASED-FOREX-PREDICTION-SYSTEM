# AI FOREX Autotrader

This directory is an isolated, experimental automated-trading component. It does not change the existing academic signal dashboard or its production deployment.

## Current status

- Architecture and safety requirements documented.
- MT5 Expert Advisor prototype is demo-account-only.
- Live trading is deliberately disabled.
- No broker passwords, investor passwords, API keys, or terminal credentials belong in this repository.
- No claim of profitability is made. Signals and AI scores require out-of-sample validation.

## Intended architecture

1. **MT5 execution adapter (MQL5):** Runs inside the broker's MT5 desktop terminal on Windows or a compatible Windows VPS. Android MT5 is for monitoring/manual actions; it cannot host an Expert Advisor.
2. **AI research service (Python):** Builds features and evaluates separately trained models (technical/rule-based baseline, classical ML, sequence/deep-learning experiments, and optional news sentiment). Reinforcement learning is research-only until it demonstrates robust out-of-sample performance.
3. **Broker profiles:** One configuration per broker/account/server. MT5 handles broker connectivity; this is not one universal login or one broker API.
4. **Mobile control panel:** A secure web dashboard can show status and request pause/resume. It must never expose trading credentials or permit unauthenticated order commands.
5. **Risk governor:** Enforces account-level and daily loss limits independently of AI predictions.

## Development stages

- [x] Create an isolated feature branch.
- [x] Add a demo-only MT5 EA prototype.
- [ ] Compile and test in MetaEditor.
- [ ] Backtest with realistic spread, commission, swap, and slippage.
- [ ] Run forward tests on a demo account.
- [ ] Add authenticated AI-to-EA signal transport.
- [ ] Add broker/account profiles and Android dashboard.
- [ ] Review operational security and failure recovery.
- [ ] Consider live trading only after explicit user approval and successful testing.

## Run requirements

The EA must be installed in the MT5 desktop terminal's `MQL5/Experts` directory and compiled in MetaEditor. A Windows PC or Windows VPS must keep that terminal running. The source can be edited and versioned on GitHub, but GitHub itself does not execute trades.

## Safety defaults

- Demo account only.
- `AllowDemoTrading=false` until the user deliberately enables demo testing.
- No live-account order execution in this prototype.
- One position per symbol/magic number.
- Risk-based position sizing with broker volume constraints.
- ATR-based stop loss and 2R take profit.
- Spread filter and new-bar evaluation.
- A trading system can lose money; demo testing and backtesting do not guarantee live results.
