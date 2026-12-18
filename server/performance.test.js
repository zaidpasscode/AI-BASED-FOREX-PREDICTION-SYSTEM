import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSignal } from './performance.js';
test('scores a profitable BUY as a win',()=>assert.deepEqual(evaluateSignal('BUY',1.1,1.101),{outcome:'WIN',returnPct:0.09091}));
test('scores a profitable SELL as a win',()=>assert.equal(evaluateSignal('SELL',1.1,1.09).outcome,'WIN'));
test('scores a losing directional call as a loss',()=>assert.equal(evaluateSignal('BUY',1.1,1.09).outcome,'LOSS'));
test('does not score HOLD signals',()=>assert.deepEqual(evaluateSignal('HOLD',1.1,1.2),{outcome:'NOT_SCORED',returnPct:null}));
test('rejects invalid prices',()=>assert.throws(()=>evaluateSignal('BUY',0,1),/positive finite/i));