export function evaluateSignal(action, entryPrice, exitPrice) {
  const entry = Number(entryPrice), exit = Number(exitPrice);
  if (!['BUY','SELL'].includes(action)) return { outcome: 'NOT_SCORED', returnPct: null };
  if (!Number.isFinite(entry) || !Number.isFinite(exit) || entry <= 0 || exit <= 0) throw new Error('Entry and exit prices must be positive finite numbers');
  const directionalReturn = (action === 'BUY' ? exit - entry : entry - exit) / entry * 100;
  const outcome = directionalReturn > 0 ? 'WIN' : directionalReturn < 0 ? 'LOSS' : 'BREAKEVEN';
  return { outcome, returnPct: Number(directionalReturn.toFixed(5)) };
}