import test from 'node:test';
import assert from 'node:assert/strict';
import { runBacktest } from './backtest.js';

const series = (length, closeAt) => Array.from({ length }, (_, i) => ({ close: closeAt(i) }));

test('backtest evaluates rising-market BUY signals without future-data access', () => {
  const result = runBacktest(series(100, i => 1 + i * 0.001));
  assert.ok(result.totalTrades > 0);
  assert.equal(result.wins, result.totalTrades);
  assert.equal(result.losses, 0);
  assert.equal(result.winRate, 100);
  assert.equal(result.costsIncluded, false);
});

test('backtest evaluates falling-market SELL signals', () => {
  const result = runBacktest(series(100, i => 1.2 - i * 0.001));
  assert.ok(result.totalTrades > 0);
  assert.equal(result.wins, result.totalTrades);
  assert.equal(result.losses, 0);
});

test('flat prices produce no directional trades', () => {
  const result = runBacktest(series(100, () => 1.1));
  assert.equal(result.totalTrades, 0);
  assert.equal(result.winRate, null);
  assert.equal(result.netReturnPct, 0);
});

test('rejects invalid candle prices and invalid configuration', () => {
  assert.throws(() => runBacktest([{ close: 1 }, { close: 0 }]), /positive finite/i);
  assert.throws(() => runBacktest(series(100, i => 1 + i * 0.001), { warmupCandles: 20 }), /Warmup/i);
});

test('does not emit a trade without a complete future evaluation horizon', () => {
  const result = runBacktest(series(62, i => 1 + i * 0.001), { warmupCandles: 60, horizonCandles: 3 });
  assert.equal(result.totalTrades, 0);
});
