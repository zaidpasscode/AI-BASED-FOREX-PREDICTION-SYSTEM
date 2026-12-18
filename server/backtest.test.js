import test from 'node:test';
import assert from 'node:assert/strict';
import { runBacktest } from './backtest.js';

const rising = length => Array.from({length},(_,i)=>({close:1.1+i*0.0001+Math.sin(i*0.5)*0.001}));
const falling = length => Array.from({length},(_,i)=>({close:1.2-i*0.0001-Math.sin(i*0.5)*0.001}));
const flat = length => Array.from({length},()=>({close:1.1}));

test('backtest finds and evaluates qualifying rising-market signals',()=>{
  const result=runBacktest(rising(100));
  assert.ok(result.totalTrades>0);
  assert.equal(result.totalTrades,result.wins+result.losses+result.breakeven);
  assert.equal(result.costsIncluded,false);
  assert.ok(Number.isFinite(result.netReturnPct));
});

test('backtest finds and evaluates qualifying falling-market signals',()=>{
  const result=runBacktest(falling(100));
  assert.ok(result.totalTrades>0);
  assert.equal(result.totalTrades,result.wins+result.losses+result.breakeven);
});

test('flat prices produce no directional trades',()=>{
  const result=runBacktest(flat(100));
  assert.equal(result.totalTrades,0);
  assert.equal(result.winRate,null);
  assert.equal(result.netReturnPct,0);
});

test('rejects invalid candle prices and invalid configuration',()=>{
  assert.throws(()=>runBacktest([{close:1},{close:0}]),/positive finite/i);
  assert.throws(()=>runBacktest(rising(100),{warmupCandles:20}),/Warmup/i);
});

test('does not emit a trade without a complete future evaluation horizon',()=>{
  const result=runBacktest(rising(62),{warmupCandles:60,horizonCandles:3});
  assert.equal(result.totalTrades,0);
});
