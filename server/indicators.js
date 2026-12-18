const average = values => values.reduce((sum, value) => sum + value, 0) / values.length;
function emaSeries(values, period) {
  if (values.length < period) return [];
  const multiplier = 2 / (period + 1);
  let current = average(values.slice(0, period));
  const result = Array(period - 1).fill(null); result.push(current);
  for (let i = period; i < values.length; i++) { current = (values[i] - current) * multiplier + current; result.push(current); }
  return result;
}
function calculateRsi(closes, period = 14) {
  if (closes.length <= period) return null;
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) { const d = closes[i] - closes[i-1]; gains += Math.max(d,0); losses += Math.max(-d,0); }
  let avgGain = gains / period, avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) { const d = closes[i] - closes[i-1]; avgGain = (avgGain*(period-1)+Math.max(d,0))/period; avgLoss = (avgLoss*(period-1)+Math.max(-d,0))/period; }
  return avgLoss === 0 ? 100 : 100 - 100/(1 + avgGain/avgLoss);
}
export function calculateIndicators(candles) {
  const closes = candles.map(c => Number(c.close));
  if (closes.some(v => !Number.isFinite(v) || v <= 0)) throw new Error('Candles contain an invalid closing price');
  if (closes.length < 60) return {action:'WAIT',confidence:0,reason:'At least 60 valid candles are required for the indicator set.',trend:'Insufficient data',rsi:null,maTrend:'Unavailable',macd:null,macdSignal:null,explanation:'Waiting for enough market history. No prediction is issued with incomplete indicator data.'};
  const sma20 = average(closes.slice(-20)), sma50 = average(closes.slice(-50));
  const e12=emaSeries(closes,12), e26=emaSeries(closes,26);
  const line=closes.map((_,i)=>e12[i]==null||e26[i]==null?null:e12[i]-e26[i]);
  const valid=line.filter(v=>v!=null), sig=emaSeries(valid,9);
  const macd=valid.at(-1), macdSignal=sig.at(-1), rsi=calculateRsi(closes), latest=closes.at(-1);
  const bullTrend=latest>sma20&&sma20>sma50, bearTrend=latest<sma20&&sma20<sma50;
  const bullMomentum=rsi>50&&rsi<70&&macd>macdSignal, bearMomentum=rsi<50&&rsi>30&&macd<macdSignal;
  let action='HOLD',confidence=50,reason='Trend and momentum do not agree; wait for clearer confirmation.';
  if(bullTrend&&bullMomentum){action='BUY';confidence=Math.min(85,63+Math.round((rsi-50)*0.5));reason='Bullish alignment: price is above SMA(20), SMA(20) is above SMA(50), RSI confirms positive momentum without overbought conditions, and MACD is above its signal line.'}
  else if(bearTrend&&bearMomentum){action='SELL';confidence=Math.min(85,63+Math.round((50-rsi)*0.5));reason='Bearish alignment: price is below SMA(20), SMA(20) is below SMA(50), RSI confirms negative momentum without oversold conditions, and MACD is below its signal line.'}
  else if(rsi>=70||rsi<=30)reason='RSI indicates potentially stretched momentum; the system waits instead of chasing an extended move.';
  else if(bullTrend||bearTrend)reason='Moving averages show a directional trend, but RSI and MACD do not both confirm it.';
  return {action,confidence,reason,rsi:Number(rsi.toFixed(1)),trend:bullTrend?'Bullish':bearTrend?'Bearish':'Sideways',maTrend:bullTrend?'Bullish':bearTrend?'Bearish':'Mixed',macd:Number(macd.toFixed(6)),macdSignal:Number(macdSignal.toFixed(6)),sma20:Number(sma20.toFixed(6)),sma50:Number(sma50.toFixed(6)),explanation:'Rule-based technical analysis using SMA(20), SMA(50), Wilder RSI(14), and MACD(12,26,9). Confidence is a heuristic confluence score, not a probability or measured win rate.'};
}