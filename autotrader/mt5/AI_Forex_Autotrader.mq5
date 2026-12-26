//+------------------------------------------------------------------+
//| AI_Forex_Autotrader.mq5                                          |
//| Demo-only prototype. Not validated or compiled in this commit.   |
//| Live-account trading is intentionally blocked.                   |
//+------------------------------------------------------------------+
#property strict
#property version   "0.1.0"
#property description "Demo-only EMA/RSI/MACD + ATR risk-managed EA prototype"

#include <Trade/Trade.mqh>

CTrade trade;

input bool   AllowDemoTrading       = false; // Must be explicitly enabled on a DEMO account
input double RiskPercent            = 0.50;  // Initial research setting; not a recommendation
input double StopAtrMultiplier      = 1.50;
input double RewardRisk             = 2.00;
input int    FastEmaPeriod           = 20;
input int    SlowEmaPeriod           = 50;
input int    RsiPeriod               = 14;
input int    AtrPeriod               = 14;
input int    MacdFast                = 12;
input int    MacdSlow                = 26;
input int    MacdSignal              = 9;
input int    MaxSpreadPoints         = 30;
input ulong  MagicNumber             = 26122601;

int hFastEma = INVALID_HANDLE;
int hSlowEma = INVALID_HANDLE;
int hRsi     = INVALID_HANDLE;
int hAtr     = INVALID_HANDLE;
int hMacd    = INVALID_HANDLE;
datetime lastBarTime = 0;

//+------------------------------------------------------------------+
int OnInit()
{
   if(AccountInfoInteger(ACCOUNT_TRADE_MODE) != ACCOUNT_TRADE_MODE_DEMO)
   {
      Print("Safety stop: this prototype only runs on MT5 demo accounts.");
      return INIT_FAILED;
   }

   if(!AllowDemoTrading)
   {
      Print("Demo trading is disabled. Set AllowDemoTrading=true only after reviewing the code.");
      return INIT_SUCCEEDED;
   }

   if(RiskPercent <= 0.0 || RiskPercent > 1.0 || StopAtrMultiplier <= 0.0 || RewardRisk <= 0.0)
   {
      Print("Invalid risk or stop/target inputs.");
      return INIT_PARAMETERS_INCORRECT;
   }

   hFastEma = iMA(_Symbol, _Period, FastEmaPeriod, 0, MODE_EMA, PRICE_CLOSE);
   hSlowEma = iMA(_Symbol, _Period, SlowEmaPeriod, 0, MODE_EMA, PRICE_CLOSE);
   hRsi     = iRSI(_Symbol, _Period, RsiPeriod, PRICE_CLOSE);
   hAtr     = iATR(_Symbol, _Period, AtrPeriod);
   hMacd    = iMACD(_Symbol, _Period, MacdFast, MacdSlow, MacdSignal, PRICE_CLOSE);

   if(hFastEma == INVALID_HANDLE || hSlowEma == INVALID_HANDLE ||
      hRsi == INVALID_HANDLE || hAtr == INVALID_HANDLE || hMacd == INVALID_HANDLE)
   {
      Print("Could not create one or more indicator handles. Error: ", GetLastError());
      return INIT_FAILED;
   }

   trade.SetExpertMagicNumber(MagicNumber);
   trade.SetDeviationInPoints(10);
   Print("AI Forex demo prototype initialized on ", _Symbol, " / ", EnumToString(_Period));
   return INIT_SUCCEEDED;
}

//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   if(hFastEma != INVALID_HANDLE) IndicatorRelease(hFastEma);
   if(hSlowEma != INVALID_HANDLE) IndicatorRelease(hSlowEma);
   if(hRsi != INVALID_HANDLE)     IndicatorRelease(hRsi);
   if(hAtr != INVALID_HANDLE)     IndicatorRelease(hAtr);
   if(hMacd != INVALID_HANDLE)    IndicatorRelease(hMacd);
}

//+------------------------------------------------------------------+
void OnTick()
{
   if(!AllowDemoTrading) return;
   if(AccountInfoInteger(ACCOUNT_TRADE_MODE) != ACCOUNT_TRADE_MODE_DEMO) return;

   datetime barTime = iTime(_Symbol, _Period, 0);
   if(barTime == 0 || barTime == lastBarTime) return;
   lastBarTime = barTime;

   MqlTick tick;
   if(!SymbolInfoTick(_Symbol, tick)) return;

   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   if(point <= 0.0) return;
   int spread = (int)MathRound((tick.ask - tick.bid) / point);
   if(spread > MaxSpreadPoints)
   {
      Print("Spread filter blocked entry: ", spread, " points.");
      return;
   }

   if(HasOpenPositionForThisEA()) return;

   double fast[3], slow[3], rsi[3], atr[3], macdMain[3], macdSignal[3];
   ArraySetAsSeries(fast, true);
   ArraySetAsSeries(slow, true);
   ArraySetAsSeries(rsi, true);
   ArraySetAsSeries(atr, true);
   ArraySetAsSeries(macdMain, true);
   ArraySetAsSeries(macdSignal, true);

   if(CopyBuffer(hFastEma, 0, 0, 3, fast) < 3 ||
      CopyBuffer(hSlowEma, 0, 0, 3, slow) < 3 ||
      CopyBuffer(hRsi, 0, 0, 3, rsi) < 3 ||
      CopyBuffer(hAtr, 0, 0, 3, atr) < 3 ||
      CopyBuffer(hMacd, 0, 0, 3, macdMain) < 3 ||
      CopyBuffer(hMacd, 1, 0, 3, macdSignal) < 3)
   {
      Print("Not enough indicator data yet.");
      return;
   }

   // Use the last fully closed candle (index 1).
   bool buySignal  = fast[1] > slow[1] && rsi[1] > 55.0 && macdMain[1] > macdSignal[1];
   bool sellSignal = fast[1] < slow[1] && rsi[1] < 45.0 && macdMain[1] < macdSignal[1];

   if(!buySignal && !sellSignal) return;
   if(atr[1] <= 0.0) return;

   double stopDistance = atr[1] * StopAtrMultiplier;
   if(buySignal)
      SubmitDemoOrder(ORDER_TYPE_BUY, tick.ask, stopDistance);
   else if(sellSignal)
      SubmitDemoOrder(ORDER_TYPE_SELL, tick.bid, stopDistance);
}

//+------------------------------------------------------------------+
bool HasOpenPositionForThisEA()
{
   for(int i = PositionsTotal() - 1; i >= 0; --i)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetString(POSITION_SYMBOL) == _Symbol &&
         (ulong)PositionGetInteger(POSITION_MAGIC) == MagicNumber)
         return true;
   }
   return false;
}

//+------------------------------------------------------------------+
double CalculateRiskVolume(ENUM_ORDER_TYPE orderType, double entry, double stopLoss)
{
   double balance = AccountInfoDouble(ACCOUNT_BALANCE);
   double riskMoney = balance * (RiskPercent / 100.0);
   double oneLotProfit = 0.0;

   if(riskMoney <= 0.0 ||
      !OrderCalcProfit(orderType, _Symbol, 1.0, entry, stopLoss, oneLotProfit))
   {
      Print("Could not calculate risk volume. Error: ", GetLastError());
      return 0.0;
   }

   double oneLotLoss = MathAbs(oneLotProfit);
   if(oneLotLoss <= 0.0) return 0.0;

   double rawVolume = riskMoney / oneLotLoss;
   double minVolume = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxVolume = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   if(step <= 0.0) return 0.0;

   // Round down so volume does not exceed the calculated risk.
   double volume = MathFloor(rawVolume / step) * step;
   volume = MathMin(volume, maxVolume);
   if(volume < minVolume)
   {
      Print("Calculated volume is below broker minimum; trade skipped to avoid exceeding risk.");
      return 0.0;
   }

   int digits = 2;
   if(step < 0.01) digits = 3;
   if(step < 0.001) digits = 4;
   return NormalizeDouble(volume, digits);
}

//+------------------------------------------------------------------+
void SubmitDemoOrder(ENUM_ORDER_TYPE orderType, double entry, double stopDistance)
{
   int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);
   double sl = 0.0, tp = 0.0;

   if(orderType == ORDER_TYPE_BUY)
   {
      sl = NormalizeDouble(entry - stopDistance, digits);
      tp = NormalizeDouble(entry + stopDistance * RewardRisk, digits);
   }
   else
   {
      sl = NormalizeDouble(entry + stopDistance, digits);
      tp = NormalizeDouble(entry - stopDistance * RewardRisk, digits);
   }

   double volume = CalculateRiskVolume(orderType, entry, sl);
   if(volume <= 0.0) return;

   bool sent = false;
   if(orderType == ORDER_TYPE_BUY)
      sent = trade.Buy(volume, _Symbol, 0.0, sl, tp, "AI Forex demo BUY");
   else
      sent = trade.Sell(volume, _Symbol, 0.0, sl, tp, "AI Forex demo SELL");

   if(!sent)
      Print("Order rejected. Retcode: ", trade.ResultRetcode(), " / ", trade.ResultRetcodeDescription());
   else
      Print("Demo order submitted. Ticket: ", trade.ResultOrder(), " Volume: ", volume);
}
//+------------------------------------------------------------------+
