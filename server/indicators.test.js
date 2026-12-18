import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateIndicators } from './indicators.js';
const candles = values => values.map(close => ({close}));
test('WAIT when candle history is insufficient',()=>{const r=calculateIndicators(candles(Array.from({length:40},(_,i)=>1+i*.001)));assert.equal(r.action,'WAIT');assert.equal(r.confidence,0)});
test('rejects invalid close prices',()=>assert.throws(()=>calculateIndicators(candles([1,2,0,...Array(60).fill(3)])),/invalid closing price/i));
test('calculates finite indicators for a rising market',()=>{const r=calculateIndicators(candles(Array.from({length:100},(_,i)=>1+i*.001)));assert.equal(r.trend,'Bullish');assert.ok(Number.isFinite(r.rsi));assert.ok(Number.isFinite(r.macd));assert.ok(r.confidence<=85);assert.match(r.explanation,/not a probability/i)});
test('calculates finite indicators for a falling market',()=>{const r=calculateIndicators(candles(Array.from({length:100},(_,i)=>1.2-i*.001)));assert.equal(r.trend,'Bearish');assert.ok(Number.isFinite(r.macdSignal));assert.ok(r.confidence<=85)});