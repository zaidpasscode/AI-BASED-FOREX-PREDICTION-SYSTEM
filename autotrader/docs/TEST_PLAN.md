# Test plan

No live trading is permitted during this phase.

## Static and compile checks
- Compile the EA in MetaEditor with zero errors and review all warnings.
- Verify the demo-account guard blocks real accounts.
- Verify AllowDemoTrading=false submits no orders.
- Verify indicator handles are released and data availability is checked.

## Strategy tests
- Test BUY, SELL, and HOLD conditions independently.
- Test missing/insufficient candle data.
- Test spread above and below the configured threshold.
- Test one-position-per-symbol/magic-number behavior.
- Test broker minimum volume, volume step, stop level, and tick-size differences.
- Test rejected orders and disconnected terminal behavior.

## Risk tests
- Verify calculated loss at stop does not exceed configured risk before commissions/gaps.
- Skip trades when minimum lot would exceed the risk budget.
- Test daily loss and maximum drawdown controls before any live-mode design.
- Confirm all limits are enforced by the EA, not only the AI service.

## Historical and forward testing
- Use chronological train/validation/test splits and walk-forward analysis.
- Include spread, commission, swap, slippage, and realistic execution assumptions.
- Compare against buy-and-hold where relevant, a simple baseline, and no-trade.
- Run on demo for an extended period and inspect every order and rejection.
- Report expectancy, profit factor, max drawdown, trade count, exposure, and confidence calibration. Do not select models using win rate alone.

## Release gate
A live-trading design requires a separate review and explicit approval. Backtest or demo success is not proof of future profitability.
