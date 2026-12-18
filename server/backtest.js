import { calculateIndicators } from './indicators.js';
import { evaluateSignal } from './performance.js';

/**
 * Historical, candle-by-candle simulation. Each prediction sees only candles
 * available at that point; its result is measured against the close after
 * horizonCandles. Returns are directional close-to-close percentages and do
 * not include spread, slippage, fees, latency, or position sizing.
 */
export function runBacktest(candles, { warmupCandles = 60, horizonCandles = 3 } = {}) {
  if (!Array.isArray(candles) || candles.some(c => !Number.isFinite(Number(c.close)) || Number(c.close) <= 0)) {
    throw new Error('Backtest requires candles with positive finite closing prices');
  }
  if (!Number.isInteger(warmupCandles) || warmupCandles < 60 ||
      !Number.isInteger(horizonCandles) || horizonCandles < 1) {
    throw new Error('Warmup must be at least 60 candles and horizon must be a positive integer');
  }

  const trades = [];
  for (let index = warmupCandles - 1; index + horizonCandles < candles.length; index++) {
    const signal = calculateIndicators(candles.slice(0, index + 1));
    if (!['BUY', 'SELL'].includes(signal.action)) continue;
    const entryPrice = Number(candles[index].close);
    const exitPrice = Number(candles[index + horizonCandles].close);
    const result = evaluateSignal(signal.action, entryPrice, exitPrice);
    trades.push({
      action: signal.action,
      confidence: signal.confidence,
      entryIndex: index,
      exitIndex: index + horizonCandles,
      entryPrice,
      exitPrice,
      outcome: result.outcome,
      returnPct: result.returnPct
    });
  }

  const wins = trades.filter(t => t.outcome === 'WIN').length;
  const losses = trades.filter(t => t.outcome === 'LOSS').length;
  const breakeven = trades.filter(t => t.outcome === 'BREAKEVEN').length;
  const winRate = wins + losses ? Number((wins / (wins + losses) * 100).toFixed(2)) : null;
  const grossProfit = trades.filter(t => t.returnPct > 0).reduce((sum, t) => sum + t.returnPct, 0);
  const grossLoss = Math.abs(trades.filter(t => t.returnPct < 0).reduce((sum, t) => sum + t.returnPct, 0));
  let equity = 1, peak = 1, maxDrawdownPct = 0;
  for (const trade of trades) {
    equity *= 1 + trade.returnPct / 100;
    peak = Math.max(peak, equity);
    if (peak > 0) maxDrawdownPct = Math.max(maxDrawdownPct, (peak - equity) / peak * 100);
  }

  return {
    methodology: 'Historical rule-based simulation; each signal uses only candles available at prediction time.',
    warmupCandles,
    horizonCandles,
    totalTrades: trades.length,
    wins,
    losses,
    breakeven,
    winRate,
    netReturnPct: Number(((equity - 1) * 100).toFixed(3)),
    profitFactor: grossLoss ? Number((grossProfit / grossLoss).toFixed(3)) : grossProfit ? null : 0,
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(3)),
    costsIncluded: false,
    trades
  };
}
