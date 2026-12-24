//+------------------------------------------------------------------+
//| FinTel EA 2.0 – operazione contraria dopo un picco               |
//|                                                                  |
//| Strategia (provata su EURUSD 1 ora apr 2017 - feb 2018:          |
//| 36 operazioni, 67% vincenti, +3,6R, profit factor 1,50 – campione |
//| piccolo, da confermare sul conto demo):                          |
//|  1. PICCO: una candela a 1 ora ampia 2,5-5 volte la media,        |
//|     con corpo pieno (almeno 60%) e volumi almeno 1,5 volte la    |
//|     media delle 20 ore precedenti.                               |
//|  2. NIENTE "CORSA": oltre 5 volte la media il prezzo spesso non  |
//|     torna indietro, quindi si salta.                             |
//|  3. CONFERMA: la candela successiva non supera l'estremo del     |
//|     picco.                                                       |
//|  4. ENTRATA contraria; obiettivo al 38% del corpo del picco,     |
//|     stop oltre l'estremo del picco (+0,5 volte la media),        |
//|     chiusura comunque dopo 6 ore.                                |
//| Filtri notizie (solo dal vivo, il calendario MT5 non funziona    |
//| nello Strategy Tester): niente ordini nei 30 minuti prima di una |
//| notizia ad alto impatto, chiusura delle posizioni 10 minuti      |
//| prima, niente operazioni contrarie dopo decisioni sui tassi e    |
//| conferenze delle banche centrali o dopo sorprese molto forti.    |
//|                                                                  |
//| Strumento di automazione senza garanzia di profitto. Il trading  |
//| con leva comporta un rischio elevato di perdere denaro.          |
//+------------------------------------------------------------------+
#property copyright "FinTel"
#property version   "2.03"
#property description "Operazione contraria dopo un picco di prezzo e volumi, con filtri notizie e limiti di rischio per conti piccoli."

#include <Trade/Trade.mqh>

input group "Strumenti"
input string InpSymbols            = "GBPUSD"; // Strumenti (nomi come nel Market Watch)

input group "Sicurezza"
input bool   InpTradingEnabled     = true;   // Trading attivo
input bool   InpAllowRealAccount   = false;  // Consenti il trading sul conto REALE (prima prova sul demo!)
input double InpFixedLots          = 0.01;   // Lotti fissi (0 = calcolati dal rischio %)
input double InpRiskPct            = 3.0;    // Rischio per operazione se i lotti non sono fissi (%)
input double InpMaxRiskPct         = 6.0;    // Rischio massimo accettato per un'operazione (%): oltre, non entra
input int    InpMaxOpen            = 2;      // Operazioni aperte al massimo
input double InpDailyLossPct       = 10.0;   // Perdita massima giornaliera (%): chiude e si ferma fino a domani
input double InpWeeklyLossPct      = 20.0;   // Perdita massima settimanale (%): chiude e si ferma fino a lunedì
input double InpMinEquity          = 50.0;   // Sotto questo capitale chiude tutto e smette di operare
input double InpMaxSpreadAtr       = 0.25;   // Spread massimo (frazione della media oraria)
input int    InpMinutesBeforeClose = 30;     // Nessun nuovo ordine negli ultimi N minuti prima della chiusura del mercato

input group "Strategia"
input double InpSpikeMin           = 2.0;    // Picco: ampiezza minima (volte la media oraria)
input double InpSpikeMax           = 5.0;    // Oltre questa ampiezza è una "corsa": non entra
input double InpVolumeMult         = 1.5;    // Volumi del picco: almeno N volte la media
input double InpTargetPct          = 38.0;   // Obiettivo: % del corpo del picco recuperata
input double InpStopBuffer         = 0.5;    // Stop oltre l'estremo del picco (volte la media oraria)
input int    InpMaxHours           = 6;      // Chiusura comunque dopo N ore
input bool   InpNewsOnly           = false;  // Solo picchi avvenuti durante una notizia ad alto impatto (solo dal vivo)

input group "Notizie (solo dal vivo)"
input bool   InpNewsFilter         = true;   // Filtri notizie attivi
input int    InpNewsBefore         = 30;     // Niente nuovi ordini N minuti prima di una notizia ad alto impatto
input int    InpCloseBefore        = 10;     // Chiude le posizioni N minuti prima di una notizia ad alto impatto
input double InpMaxSurprise        = 50.0;   // Niente operazione contraria se il dato si discosta dalle attese oltre il N%
input int    InpCentralBankHours   = 3;      // Dopo decisioni sui tassi e conferenze: niente operazioni contrarie per N ore

input group "Report e notifiche"
input string InpReportUrl          = "";     // Indirizzo della dashboard (…/api/report)
input string InpReportKey          = "";     // Chiave di scrittura della dashboard
input int    InpReportMinutes      = 3;      // Ogni quanti minuti inviare il report
input bool   InpPush               = true;   // Notifiche push sull'app MetaTrader 5 del telefono
input long   InpMagic              = 20261224; // Numero identificativo delle operazioni dell'EA

#define FT_MAXSYM 20
#define FT_GV     "FT."

struct FtSymbol
  {
   string   name, category, base, quote, note;
   bool     ok;
   datetime lastBar;
  };

FtSymbol g_sym[FT_MAXSYM];
int      g_nsym = 0;
CTrade   g_trade;
datetime g_lastReport = 0, g_lastEquityLog = 0;   // ora del computer: a mercato chiuso l'ora del server è ferma
bool     g_reportOk = false;
bool     g_paused = false;
string   g_pauseReason = "";
double   g_dayStartEquity = 0, g_weekStartEquity = 0;
int      g_dayKey = -1, g_weekKey = -1;

//+------------------------------------------------------------------+
//| Utilità                                                          |
//+------------------------------------------------------------------+
string Trim(string s) { StringTrimLeft(s); StringTrimRight(s); return s; }
string Upper(string s) { StringToUpper(s); return s; }
bool   Contains(string hay, string needle) { return StringFind(Upper(hay), Upper(needle)) >= 0; }
bool   IsTester() { return (bool)MQLInfoInteger(MQL_TESTER); }
string Gv(ulong ticket, string field) { return FT_GV + IntegerToString((long)ticket) + "." + field; }

void Notify(string msg)
  {
   Print("FinTel: ", msg);
   if(InpPush && !IsTester()) SendNotification(StringSubstr("FinTel: " + msg, 0, 255));
  }

string CategoryOf(string sym)
  {
   string path = SymbolInfoString(sym, SYMBOL_PATH);
   ENUM_SYMBOL_CALC_MODE mode = (ENUM_SYMBOL_CALC_MODE)SymbolInfoInteger(sym, SYMBOL_TRADE_CALC_MODE);
   if(Contains(path, "crypto") || Contains(sym, "BTC") || Contains(sym, "ETH")) return "Cripto";
   if(Contains(path, "metal") || Contains(sym, "XAU") || Contains(sym, "XAG")) return "Metalli";
   if(Contains(path, "indic") || Contains(path, "index") || mode == SYMBOL_CALC_MODE_CFDINDEX) return "Indici";
   if(Contains(path, "share") || Contains(path, "stock")) return "Azioni";
   if(mode == SYMBOL_CALC_MODE_FOREX || mode == SYMBOL_CALC_MODE_FOREX_NO_LEVERAGE) return "Forex";
   return "Altro";
  }

//--- minuti alla chiusura della sessione di negoziazione corrente (-1 se chiusa)
int MinutesToClose(string sym)
  {
   MqlDateTime dt;
   TimeToStruct(TimeCurrent(), dt);
   int sec = dt.hour * 3600 + dt.min * 60 + dt.sec;
   datetime from, to;
   for(uint s = 0; s < 10; s++)
     {
      if(!SymbolInfoSessionTrade(sym, (ENUM_DAY_OF_WEEK)dt.day_of_week, s, from, to)) break;
      int f = (int)from, t = (int)to;
      if(t == 0) t = 86400;
      if(sec >= f && sec < t)
        {
         int left = (t - sec) / 60;
         if(t >= 86400)   // la sessione prosegue nel giorno dopo
           {
            datetime f2, t2;
            if(SymbolInfoSessionTrade(sym, (ENUM_DAY_OF_WEEK)((dt.day_of_week + 1) % 7), 0, f2, t2) && (int)f2 == 0)
               left += ((int)t2 == 0 ? 1440 : (int)t2 / 60);
           }
         return left;
        }
     }
   return -1;
  }

//+------------------------------------------------------------------+
//| Notizie dal calendario economico di MT5                          |
//+------------------------------------------------------------------+
bool IsCentralBank(string name)
  {
   return Contains(name, "rate decision") || Contains(name, "interest rate") || Contains(name, "press conference") ||
          Contains(name, "FOMC") || Contains(name, "monetary policy");
  }

//--- notizie ad alto impatto sulle valute dello strumento tra from e to:
//--- descrizione, sorpresa massima in % rispetto alle attese, se è una banca centrale
bool FindHighNews(int idx, datetime from, datetime to, string &what, double &surprisePct, bool &centralBank)
  {
   what = ""; surprisePct = -1; centralBank = false;
   if(IsTester()) return false;
   string cur[2]; cur[0] = g_sym[idx].base; cur[1] = g_sym[idx].quote;
   bool found = false;
   for(int c = 0; c < 2; c++)
     {
      if(cur[c] == "") continue;
      MqlCalendarValue vals[];
      if(CalendarValueHistory(vals, from, to, NULL, cur[c]) <= 0) continue;
      for(int i = 0; i < ArraySize(vals); i++)
        {
         MqlCalendarEvent ev;
         if(!CalendarEventById(vals[i].event_id, ev) || ev.importance != CALENDAR_IMPORTANCE_HIGH) continue;
         found = true;
         what = cur[c] + " " + ev.name + " alle " + TimeToString(vals[i].time, TIME_MINUTES);
         if(IsCentralBank(ev.name)) centralBank = true;
         if(vals[i].HasActualValue() && vals[i].HasForecastValue())
           {
            double a = vals[i].GetActualValue(), f = vals[i].GetForecastValue();
            if(MathAbs(f) > 1e-9) surprisePct = MathMax(surprisePct, MathAbs(a - f) / MathAbs(f) * 100.0);
           }
        }
     }
   return found;
  }

//+------------------------------------------------------------------+
//| Rilevamento del picco                                            |
//+------------------------------------------------------------------+
struct FtSignal
  {
   int      dir;          // +1 long, -1 short (contrario al picco)
   double   sl, tp, avgRange;
   datetime spikeTime;
   string   why;
  };

//--- rates in serie: [1] = candela di conferma appena chiusa, [2] = picco
bool FindSpike(int idx, FtSignal &s, bool &isRun)
  {
   isRun = false;
   string sym = g_sym[idx].name;
   MqlRates r[];
   ArraySetAsSeries(r, true);
   if(CopyRates(sym, PERIOD_H1, 0, 30, r) < 30) return false;
   double avgR = 0, avgV = 0;
   for(int k = 3; k <= 16; k++) avgR += r[k].high - r[k].low;
   avgR /= 14.0;
   for(int k = 3; k <= 22; k++) avgV += (double)r[k].tick_volume;
   avgV /= 20.0;
   if(avgR <= 0 || avgV <= 0) return false;
   double rng = r[2].high - r[2].low, body = r[2].close - r[2].open;
   if(rng < InpSpikeMin * avgR || MathAbs(body) < 0.6 * rng || (double)r[2].tick_volume < InpVolumeMult * avgV) return false;
   if(rng >= InpSpikeMax * avgR) { isRun = true; return false; }
   int dir = body > 0 ? -1 : 1;
   // conferma: la candela dopo il picco non supera il suo estremo
   if(dir < 0 && r[1].high > r[2].high) return false;
   if(dir > 0 && r[1].low < r[2].low) return false;
   double entry = dir > 0 ? SymbolInfoDouble(sym, SYMBOL_ASK) : SymbolInfoDouble(sym, SYMBOL_BID);
   s.dir = dir;
   s.sl = dir < 0 ? r[2].high + InpStopBuffer * avgR : r[2].low - InpStopBuffer * avgR;
   s.tp = entry + dir * InpTargetPct / 100.0 * MathAbs(body);
   s.avgRange = avgR;
   s.spikeTime = r[2].time;
   s.why = StringFormat("picco %s di %.1f volte la media con volumi %.1f volte, confermato", body > 0 ? "al rialzo" : "al ribasso",
                        rng / avgR, (double)r[2].tick_volume / avgV);
   // il prezzo è già oltre lo stop: niente operazione
   if((entry - s.sl) * dir <= 0) return false;
   return true;
  }

//+------------------------------------------------------------------+
//| Rischio e limiti                                                 |
//+------------------------------------------------------------------+
int CountOpen()
  {
   int n = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t != 0 && PositionGetInteger(POSITION_MAGIC) == InpMagic) n++;
     }
   return n;
  }

bool HasPosition(string sym)
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t != 0 && PositionGetInteger(POSITION_MAGIC) == InpMagic && PositionGetString(POSITION_SYMBOL) == sym) return true;
     }
   return false;
  }

double NormalizeLots(string sym, double lots)
  {
   double step = SymbolInfoDouble(sym, SYMBOL_VOLUME_STEP), mn = SymbolInfoDouble(sym, SYMBOL_VOLUME_MIN), mx = SymbolInfoDouble(sym, SYMBOL_VOLUME_MAX);
   if(step <= 0) step = 0.01;
   lots = MathFloor(lots / step + 1e-9) * step;
   if(lots < mn) lots = mn;
   if(lots > mx) lots = mx;
   return NormalizeDouble(lots, 8);
  }

//--- lotti fissi o dal rischio %; rifiuta se il rischio supera il massimo o se il margine non basta
double LotsFor(string sym, int dir, double entry, double sl, string &why)
  {
   why = "";
   double equity = AccountInfoDouble(ACCOUNT_EQUITY), lossPerLot = 0, margin = 0;
   ENUM_ORDER_TYPE ot = dir > 0 ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
   if(equity <= 0 || !OrderCalcProfit(ot, sym, 1.0, entry, sl, lossPerLot) || lossPerLot >= 0) { why = "impossibile calcolare la perdita allo stop"; return 0; }
   lossPerLot = -lossPerLot;
   double lots = NormalizeLots(sym, InpFixedLots > 0 ? InpFixedLots : equity * InpRiskPct / 100.0 / lossPerLot);
   double riskPct = lots * lossPerLot / equity * 100.0;
   if(riskPct > InpMaxRiskPct) { why = StringFormat("rischio %.1f%% oltre il massimo %.1f%%", riskPct, InpMaxRiskPct); return 0; }
   if(!OrderCalcMargin(ot, sym, lots, entry, margin) || margin <= 0) { why = "impossibile calcolare il margine"; return 0; }
   if(margin > AccountInfoDouble(ACCOUNT_MARGIN_FREE) * 0.8)
     { why = StringFormat("margine insufficiente (servono %.2f %s)", margin, AccountInfoString(ACCOUNT_CURRENCY)); return 0; }
   return lots;
  }

bool TradingAllowed(string &why)
  {
   why = "";
   if(!InpTradingEnabled) { why = "trading disattivato nelle impostazioni"; return false; }
   if(!IsTester() && AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_REAL && !InpAllowRealAccount)
     { why = "conto reale: abilita «Consenti il trading sul conto REALE» quando sei pronto"; return false; }
   if(!IsTester() && (!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED)))
     { why = "trading algoritmico disattivato nel terminale"; return false; }
   if(AccountInfoDouble(ACCOUNT_EQUITY) < InpMinEquity)
     { why = StringFormat("capitale sotto %.0f %s: l'EA non opera più", InpMinEquity, AccountInfoString(ACCOUNT_CURRENCY)); return false; }
   if(g_paused) { why = g_pauseReason; return false; }
   return true;
  }

void CloseAll(string reason)
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t != 0 && PositionGetInteger(POSITION_MAGIC) == InpMagic) g_trade.PositionClose(t);
     }
   Notify("chiuse tutte le operazioni: " + reason);
  }

void CheckLossLimits()
  {
   MqlDateTime dt; TimeToStruct(TimeCurrent(), dt);
   double eq = AccountInfoDouble(ACCOUNT_EQUITY);
   int dayKey = dt.year * 1000 + dt.day_of_year;
   int weekKey = dt.year * 100 + (dt.day_of_year - dt.day_of_week + 7) / 7;
   if(dayKey != g_dayKey) { g_dayKey = dayKey; g_dayStartEquity = eq; if(g_paused && StringFind(g_pauseReason, "giornaliera") >= 0) { g_paused = false; g_pauseReason = ""; } }
   if(weekKey != g_weekKey) { g_weekKey = weekKey; g_weekStartEquity = eq; if(g_paused) { g_paused = false; g_pauseReason = ""; } }
   if(eq < InpMinEquity && CountOpen() > 0) { CloseAll(StringFormat("capitale sotto %.0f", InpMinEquity)); return; }
   if(g_paused) return;
   if(g_dayStartEquity > 0 && eq <= g_dayStartEquity * (1 - InpDailyLossPct / 100.0))
     {
      g_paused = true; g_pauseReason = StringFormat("perdita giornaliera massima raggiunta (%.0f%%): pausa fino a domani", InpDailyLossPct);
      CloseAll(g_pauseReason);
     }
   else if(g_weekStartEquity > 0 && eq <= g_weekStartEquity * (1 - InpWeeklyLossPct / 100.0))
     {
      g_paused = true; g_pauseReason = StringFormat("perdita settimanale massima raggiunta (%.0f%%): pausa fino a lunedì", InpWeeklyLossPct);
      CloseAll(g_pauseReason);
     }
  }

//+------------------------------------------------------------------+
//| Apertura e gestione                                              |
//+------------------------------------------------------------------+
void TryOpen(int idx, FtSignal &s, string newsTag)
  {
   string sym = g_sym[idx].name, why;
   if(!TradingAllowed(why)) { g_sym[idx].note = "picco trovato ma non eseguito: " + why; return; }
   if(CountOpen() >= InpMaxOpen) { g_sym[idx].note = "picco trovato ma già " + IntegerToString(InpMaxOpen) + " operazioni aperte"; return; }
   int left = MinutesToClose(sym);
   if(!IsTester() && (left < 0 || left < InpMinutesBeforeClose)) { g_sym[idx].note = "picco trovato ma mercato chiuso o in chiusura"; return; }
   double ask = SymbolInfoDouble(sym, SYMBOL_ASK), bid = SymbolInfoDouble(sym, SYMBOL_BID);
   if(ask - bid > InpMaxSpreadAtr * s.avgRange) { g_sym[idx].note = "picco trovato ma spread troppo alto"; return; }
   string nw; double sp; bool cb;
   if(InpNewsFilter && FindHighNews(idx, TimeTradeServer(), TimeTradeServer() + InpNewsBefore * 60, nw, sp, cb))
     { g_sym[idx].note = "picco trovato ma è in arrivo una notizia: " + nw; return; }
   double entry = s.dir > 0 ? ask : bid;
   if((s.tp - entry) * s.dir <= 0) { g_sym[idx].note = "picco trovato ma il prezzo ha già raggiunto l'obiettivo"; return; }
   int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   double point = SymbolInfoDouble(sym, SYMBOL_POINT);
   long stopsLevel = SymbolInfoInteger(sym, SYMBOL_TRADE_STOPS_LEVEL);
   if(MathAbs(entry - s.sl) < (stopsLevel + 5) * point || MathAbs(s.tp - entry) < (stopsLevel + 5) * point)
     { g_sym[idx].note = "picco trovato ma stop o obiettivo troppo vicini"; return; }
   double lots = LotsFor(sym, s.dir, entry, s.sl, why);
   if(lots <= 0) { g_sym[idx].note = "picco trovato ma non eseguito: " + why; return; }
   double sl = NormalizeDouble(s.sl, digits), tp = NormalizeDouble(s.tp, digits);
   g_trade.SetTypeFillingBySymbol(sym);
   string cmt = (newsTag != "" ? "FT news " : "FT picco ") + (s.dir > 0 ? "L" : "S");
   bool ok = s.dir > 0 ? g_trade.Buy(lots, sym, 0, sl, tp, cmt) : g_trade.Sell(lots, sym, 0, sl, tp, cmt);
   if(!ok || (g_trade.ResultRetcode() != TRADE_RETCODE_DONE && g_trade.ResultRetcode() != TRADE_RETCODE_PLACED))
     {
      g_sym[idx].note = "ordine rifiutato dal broker: " + g_trade.ResultRetcodeDescription();
      Notify(sym + ": ordine rifiutato (" + g_trade.ResultRetcodeDescription() + ")");
      return;
     }
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t != 0 && PositionGetInteger(POSITION_MAGIC) == InpMagic && PositionGetString(POSITION_SYMBOL) == sym)
        { GlobalVariableSet(Gv(t, "exp"), (double)(TimeCurrent() + InpMaxHours * 3600)); break; }
     }
   g_sym[idx].note = "aperta " + (s.dir > 0 ? "LONG" : "SHORT") + ": " + s.why + (newsTag != "" ? " · " + newsTag : "");
   Notify(StringFormat("%s %s %.2f lotti a %s · SL %s · TP %s · %s%s", s.dir > 0 ? "LONG" : "SHORT", sym, lots, DoubleToString(entry, digits),
                       DoubleToString(sl, digits), DoubleToString(tp, digits), s.why, newsTag != "" ? " · " + newsTag : ""));
  }

//--- chiusura per tempo, prima della chiusura del mercato e prima di una notizia
void ManagePositions()
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t == 0 || PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      string sym = PositionGetString(POSITION_SYMBOL);
      datetime exp = GlobalVariableCheck(Gv(t, "exp")) ? (datetime)GlobalVariableGet(Gv(t, "exp"))
                     : (datetime)(PositionGetInteger(POSITION_TIME) + InpMaxHours * 3600);
      int left = MinutesToClose(sym);
      if(left == -1 && !IsTester()) continue;     // mercato chiuso: non si può chiudere ora
      string reason = "";
      if(TimeCurrent() >= exp) reason = "scaduto il tempo massimo di " + IntegerToString(InpMaxHours) + " ore";
      else if(!IsTester() && left < 15) reason = "il mercato sta per chiudere";
      else if(InpNewsFilter)
        {
         string nw; double sp; bool cb;
         for(int k = 0; k < g_nsym; k++)
            if(g_sym[k].name == sym && FindHighNews(k, TimeTradeServer(), TimeTradeServer() + InpCloseBefore * 60, nw, sp, cb)) reason = "notizia in arrivo: " + nw;
        }
      if(reason != "" && g_trade.PositionClose(t)) Notify(sym + ": operazione chiusa, " + reason);
     }
   for(int g = GlobalVariablesTotal() - 1; g >= 0; g--)
     {
      string nm = GlobalVariableName(g);
      int p = StringFind(nm, ".exp");
      if(StringFind(nm, FT_GV) != 0 || p < 0) continue;
      ulong ticket = (ulong)StringToInteger(StringSubstr(nm, StringLen(FT_GV), p - StringLen(FT_GV)));
      if(ticket > 0 && !PositionSelectByTicket(ticket)) GlobalVariableDel(nm);
     }
  }

void ScanSymbols()
  {
   for(int i = 0; i < g_nsym; i++)
     {
      if(!g_sym[i].ok) continue;
      string sym = g_sym[i].name;
      datetime bar = iTime(sym, PERIOD_H1, 0);
      if(bar == 0 || bar == g_sym[i].lastBar) continue;
      bool first = g_sym[i].lastBar == 0;
      g_sym[i].lastBar = bar;
      if(first || HasPosition(sym)) continue;
      FtSignal s; bool isRun;
      if(!FindSpike(i, s, isRun))
        {
         if(isRun) g_sym[i].note = "corsa troppo forte alle " + TimeToString(iTime(sym, PERIOD_H1, 2), TIME_MINUTES) + ": nessuna operazione contraria";
         continue;
        }
      // notizia legata al picco (da 45 minuti prima a fine candela)
      string nw, tag = ""; double sp; bool cb;
      bool news = InpNewsFilter && FindHighNews(i, s.spikeTime - 45 * 60, s.spikeTime + 3600, nw, sp, cb);
      if(news)
        {
         if(cb) { g_sym[i].note = "picco dopo una decisione di banca centrale (" + nw + "): nessuna operazione contraria"; continue; }
         if(sp >= InpMaxSurprise) { g_sym[i].note = StringFormat("picco dopo una sorpresa forte (%.0f%% dalle attese, %s): nessuna operazione contraria", sp, nw); continue; }
         tag = "notizia: " + nw + (sp >= 0 ? StringFormat(" (%.0f%% dalle attese)", sp) : "");
        }
      // banca centrale nelle ultime ore: il movimento può proseguire a lungo
      if(InpNewsFilter && FindHighNews(i, TimeTradeServer() - InpCentralBankHours * 3600, TimeTradeServer(), nw, sp, cb) && cb)
        { g_sym[i].note = "decisione di banca centrale recente (" + nw + "): nessuna operazione contraria"; continue; }
      if(InpNewsOnly && !news && !IsTester()) { g_sym[i].note = "picco senza notizia: ignorato (impostazione «solo notizie»)"; continue; }
      TryOpen(i, s, tag);
     }
  }

//+------------------------------------------------------------------+
//| Report per la dashboard                                          |
//+------------------------------------------------------------------+
string J(string s)
  {
   StringReplace(s, "\\", "\\\\"); StringReplace(s, "\"", "\\\""); StringReplace(s, "\n", " "); StringReplace(s, "\r", " "); StringReplace(s, "\t", " ");
   return "\"" + s + "\"";
  }
string N(double v, int d = 2) { if(!MathIsValidNumber(v)) return "null"; return DoubleToString(v, d); }
string B(bool v) { return v ? "true" : "false"; }

double EffectiveLeverage(string sym)
  {
   double price = SymbolInfoDouble(sym, SYMBOL_ASK), margin = 0, value = 0;
   if(price <= 0 || !OrderCalcMargin(ORDER_TYPE_BUY, sym, 1.0, price, margin) || margin <= 0) return 0;
   if(!OrderCalcProfit(ORDER_TYPE_BUY, sym, 1.0, price, price * 1.01, value) || value <= 0) return 0;
   return value * 100.0 / margin;
  }

void LogEquity()
  {
   if(TimeLocal() - g_lastEquityLog < 900) return;
   g_lastEquityLog = TimeLocal();
   int h = FileOpen("FinTel_equity.csv", FILE_READ | FILE_WRITE | FILE_TXT | FILE_ANSI);
   if(h == INVALID_HANDLE) return;
   FileSeek(h, 0, SEEK_END);
   FileWriteString(h, IntegerToString((long)TimeCurrent()) + "," + N(AccountInfoDouble(ACCOUNT_BALANCE)) + "," + N(AccountInfoDouble(ACCOUNT_EQUITY)) + "," +
                   N(AccountInfoDouble(ACCOUNT_MARGIN)) + "\r\n");
   FileClose(h);
  }

string EquityJson()
  {
   string lines[]; int n = 0;
   int h = FileOpen("FinTel_equity.csv", FILE_READ | FILE_TXT | FILE_ANSI);
   if(h != INVALID_HANDLE)
     {
      while(!FileIsEnding(h)) { string l = FileReadString(h); if(StringLen(l) > 5) { ArrayResize(lines, n + 1); lines[n++] = l; } }
      FileClose(h);
     }
   string out = "[";
   int from = MathMax(0, n - 3000);
   for(int i = from; i < n; i++) out += (i > from ? "," : "") + "[" + lines[i] + "]";
   return out + "]";
  }

string BuildReport()
  {
   string why;
   bool allowed = TradingAllowed(why);
   string js = "{\"version\":\"2.03\",\"ts\":" + IntegerToString((long)TimeCurrent()) + ",\"ts_utc\":" + IntegerToString((long)TimeGMT());
   js += ",\"account\":{\"login\":" + J(StringSubstr(IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN)), 0, 3) + "•••") + ",\"server\":" + J(AccountInfoString(ACCOUNT_SERVER)) +
         ",\"company\":" + J(AccountInfoString(ACCOUNT_COMPANY)) + ",\"currency\":" + J(AccountInfoString(ACCOUNT_CURRENCY)) +
         ",\"mode\":" + J(AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_REAL ? "reale" : "demo") +
         ",\"balance\":" + N(AccountInfoDouble(ACCOUNT_BALANCE)) + ",\"equity\":" + N(AccountInfoDouble(ACCOUNT_EQUITY)) +
         ",\"margin\":" + N(AccountInfoDouble(ACCOUNT_MARGIN)) + ",\"free_margin\":" + N(AccountInfoDouble(ACCOUNT_MARGIN_FREE)) +
         ",\"margin_level\":" + N(AccountInfoDouble(ACCOUNT_MARGIN_LEVEL)) + ",\"leverage\":" + IntegerToString(AccountInfoInteger(ACCOUNT_LEVERAGE)) +
         ",\"stopout\":" + N(AccountInfoDouble(ACCOUNT_MARGIN_SO_SO)) + "}";
   js += ",\"status\":{\"trading\":" + B(allowed) + ",\"reason\":" + J(why) + ",\"paused\":" + B(g_paused) +
         ",\"day_start_equity\":" + N(g_dayStartEquity) + ",\"week_start_equity\":" + N(g_weekStartEquity) + "}";
   js += ",\"settings\":{\"strategy\":\"picco\",\"fixed_lots\":" + N(InpFixedLots) + ",\"risk_pct\":" + N(InpRiskPct) + ",\"max_risk_pct\":" + N(InpMaxRiskPct) +
         ",\"max_open\":" + IntegerToString(InpMaxOpen) + ",\"daily_loss_pct\":" + N(InpDailyLossPct) + ",\"weekly_loss_pct\":" + N(InpWeeklyLossPct) +
         ",\"min_equity\":" + N(InpMinEquity) + ",\"spike_min\":" + N(InpSpikeMin, 1) + ",\"spike_max\":" + N(InpSpikeMax, 1) + ",\"volume_mult\":" + N(InpVolumeMult, 1) +
         ",\"target_pct\":" + N(InpTargetPct, 0) + ",\"max_hours\":" + IntegerToString(InpMaxHours) + ",\"news_only\":" + B(InpNewsOnly) +
         ",\"news_filter\":" + B(InpNewsFilter) + ",\"magic\":" + IntegerToString(InpMagic) + "}";
   js += ",\"symbols\":[";
   for(int i = 0; i < g_nsym; i++)
     {
      string s = g_sym[i].name;
      int d = (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
      js += (i > 0 ? "," : "") + "{\"name\":" + J(s) + ",\"ok\":" + B(g_sym[i].ok) + ",\"category\":" + J(g_sym[i].category) +
            ",\"bid\":" + N(SymbolInfoDouble(s, SYMBOL_BID), d) + ",\"spread\":" + N(SymbolInfoDouble(s, SYMBOL_ASK) - SymbolInfoDouble(s, SYMBOL_BID), d) +
            ",\"leverage\":" + N(EffectiveLeverage(s), 0) + ",\"minutes_to_close\":" + IntegerToString(MinutesToClose(s)) +
            ",\"swap_3day\":" + IntegerToString(SymbolInfoInteger(s, SYMBOL_SWAP_ROLLOVER3DAYS)) + ",\"note\":" + J(g_sym[i].note) + "}";
     }
   js += "],\"positions\":[";
   int np = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t == 0) continue;
      string s = PositionGetString(POSITION_SYMBOL), cm = PositionGetString(POSITION_COMMENT);
      int d = (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
      bool ea = PositionGetInteger(POSITION_MAGIC) == InpMagic;
      double vol = PositionGetDouble(POSITION_VOLUME), open = PositionGetDouble(POSITION_PRICE_OPEN), margin = 0, value = 0;
      long type = PositionGetInteger(POSITION_TYPE);
      OrderCalcMargin(type == POSITION_TYPE_BUY ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, s, vol, open, margin);
      OrderCalcProfit(ORDER_TYPE_BUY, s, vol, open, open * 1.01, value);
      js += (np++ > 0 ? "," : "") + "{\"ticket\":" + IntegerToString((long)t) + ",\"symbol\":" + J(s) + ",\"category\":" + J(CategoryOf(s)) +
            ",\"ea\":" + B(ea) + ",\"dir\":" + J(type == POSITION_TYPE_BUY ? "LONG" : "SHORT") + ",\"volume\":" + N(vol) +
            ",\"open_time\":" + IntegerToString(PositionGetInteger(POSITION_TIME)) + ",\"open\":" + N(open, d) + ",\"price\":" + N(PositionGetDouble(POSITION_PRICE_CURRENT), d) +
            ",\"sl\":" + N(PositionGetDouble(POSITION_SL), d) + ",\"tp\":" + N(PositionGetDouble(POSITION_TP), d) + ",\"profit\":" + N(PositionGetDouble(POSITION_PROFIT)) +
            ",\"swap\":" + N(PositionGetDouble(POSITION_SWAP)) + ",\"margin\":" + N(margin) + ",\"notional\":" + N(value * 100.0) + ",\"comment\":" + J(cm);
      if(ea)
        {
         long exp = GlobalVariableCheck(Gv(t, "exp")) ? (long)GlobalVariableGet(Gv(t, "exp")) : PositionGetInteger(POSITION_TIME) + InpMaxHours * 3600;
         js += ",\"type\":" + J(StringFind(cm, "news") >= 0 ? "picco con notizia" : "picco") + ",\"expires\":" + IntegerToString(exp);
        }
      js += "}";
     }
   js += "],\"deals\":[";
   int nd = 0;
   if(HistorySelect(TimeCurrent() - 365 * 86400, TimeCurrent() + 3600))
     {
      int total = HistoryDealsTotal();
      for(int i = MathMax(0, total - 1500); i < total; i++)
        {
         ulong t = HistoryDealGetTicket(i);
         if(t == 0) continue;
         string s = HistoryDealGetString(t, DEAL_SYMBOL);
         int d = s == "" ? 2 : (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
         js += (nd++ > 0 ? "," : "") + "{\"ticket\":" + IntegerToString((long)t) + ",\"position\":" + IntegerToString(HistoryDealGetInteger(t, DEAL_POSITION_ID)) +
               ",\"time\":" + IntegerToString(HistoryDealGetInteger(t, DEAL_TIME)) + ",\"symbol\":" + J(s) + ",\"category\":" + J(s == "" ? "" : CategoryOf(s)) +
               ",\"type\":" + IntegerToString(HistoryDealGetInteger(t, DEAL_TYPE)) + ",\"entry\":" + IntegerToString(HistoryDealGetInteger(t, DEAL_ENTRY)) +
               ",\"ea\":" + B(HistoryDealGetInteger(t, DEAL_MAGIC) == InpMagic) +
               ",\"volume\":" + N(HistoryDealGetDouble(t, DEAL_VOLUME)) + ",\"price\":" + N(HistoryDealGetDouble(t, DEAL_PRICE), d) +
               ",\"profit\":" + N(HistoryDealGetDouble(t, DEAL_PROFIT)) + ",\"commission\":" + N(HistoryDealGetDouble(t, DEAL_COMMISSION)) +
               ",\"swap\":" + N(HistoryDealGetDouble(t, DEAL_SWAP)) + ",\"fee\":" + N(HistoryDealGetDouble(t, DEAL_FEE)) +
               ",\"comment\":" + J(HistoryDealGetString(t, DEAL_COMMENT)) + "}";
        }
     }
   js += "],\"calendar\":[";
   if(!IsTester())
     {
      string done = "|"; int nc = 0;
      for(int i = 0; i < g_nsym; i++)
        {
         string cs[2]; cs[0] = g_sym[i].base; cs[1] = g_sym[i].quote;
         for(int c = 0; c < 2; c++)
           {
            if(cs[c] == "" || StringFind(done, "|" + cs[c] + "|") >= 0) continue;
            done += cs[c] + "|";
            MqlCalendarValue vals[];
            if(CalendarValueHistory(vals, TimeTradeServer() - 3600, TimeTradeServer() + 7 * 86400, NULL, cs[c]) <= 0) continue;
            for(int v = 0; v < ArraySize(vals) && nc < 150; v++)
              {
               MqlCalendarEvent ev;
               if(!CalendarEventById(vals[v].event_id, ev) || ev.importance < CALENDAR_IMPORTANCE_MODERATE) continue;
               js += (nc++ > 0 ? "," : "") + "{\"time\":" + IntegerToString((long)vals[v].time) + ",\"currency\":" + J(cs[c]) + ",\"event\":" + J(ev.name) +
                     ",\"importance\":" + IntegerToString((int)ev.importance) + "}";
              }
           }
        }
     }
   js += "],\"equity\":" + EquityJson() + "}";
   return js;
  }

void SendReport()
  {
   if(TimeLocal() - g_lastReport < InpReportMinutes * 60) return;
   g_lastReport = TimeLocal();
   string js = BuildReport();
   int h = FileOpen("FinTel_report.json", FILE_WRITE | FILE_TXT | FILE_ANSI, 0, CP_UTF8);
   if(h != INVALID_HANDLE) { FileWriteString(h, js); FileClose(h); }
   if(IsTester()) return;
   if(InpReportUrl == "" || InpReportKey == "")
     {
      if(!g_reportOk) Print("FinTel: report alla dashboard disattivato: manca ", InpReportUrl == "" ? "l'indirizzo" : "la chiave di scrittura", " nei parametri");
      g_reportOk = true;   // il messaggio si scrive una volta sola
      return;
     }
   char data[], res[];
   string resHeaders;
   int len = StringToCharArray(js, data, 0, WHOLE_ARRAY, CP_UTF8);
   if(len > 0) ArrayResize(data, len - 1);
   ResetLastError();
   int code = WebRequest("POST", InpReportUrl, "Content-Type: application/json\r\nX-Key: " + InpReportKey + "\r\n", 15000, data, res, resHeaders);
   if(code == 200 && !g_reportOk) { Print("FinTel: report inviato alla dashboard"); g_reportOk = true; }
   if(code != 200)
     {
      g_reportOk = false;
      int err = GetLastError();
      if(code == -1 && err == 4014) Print("FinTel: aggiungi ", InpReportUrl, " in Strumenti > Opzioni > Expert Advisor > «Consenti WebRequest per gli URL elencati»");
      else Print("FinTel: invio del report non riuscito (", code, ", errore ", err, ")");
     }
  }

//+------------------------------------------------------------------+
//| Eventi                                                           |
//+------------------------------------------------------------------+
int OnInit()
  {
   if(InpFixedLots < 0 || InpRiskPct <= 0 || InpRiskPct > 20 || InpMaxRiskPct <= 0 || InpSpikeMin >= InpSpikeMax || InpMaxHours < 1)
     { Print("FinTel: impostazioni non valide"); return INIT_PARAMETERS_INCORRECT; }
   g_lastReport = 0; g_lastEquityLog = 0; g_reportOk = false;   // le variabili restano in memoria quando cambiano i parametri
   g_trade.SetExpertMagicNumber(InpMagic);
   g_trade.SetDeviationInPoints(20);
   string parts[];
   int n = StringSplit(InpSymbols, ',', parts);
   g_nsym = 0;
   for(int i = 0; i < n && g_nsym < FT_MAXSYM; i++)
     {
      string nm = Trim(parts[i]);
      if(nm == "") continue;
      g_sym[g_nsym].name = nm; g_sym[g_nsym].note = ""; g_sym[g_nsym].lastBar = 0;
      g_sym[g_nsym].ok = SymbolSelect(nm, true);
      g_sym[g_nsym].category = g_sym[g_nsym].ok ? CategoryOf(nm) : "?";
      g_sym[g_nsym].base = SymbolInfoString(nm, SYMBOL_CURRENCY_BASE);
      g_sym[g_nsym].quote = SymbolInfoString(nm, SYMBOL_CURRENCY_PROFIT);
      if(!g_sym[g_nsym].ok) Print("FinTel: strumento non trovato: ", nm, " (controlla il nome nel Market Watch)");
      g_nsym++;
     }
   if(!IsTester()) EventSetTimer(10);   // nel tester il lavoro si fa in OnTick, una volta al minuto
   string why;
   bool allowed = TradingAllowed(why);
   Notify(StringFormat("avviato su %d strumenti, %s%s", g_nsym,
                       InpFixedLots > 0 ? StringFormat("%.2f lotti fissi", InpFixedLots) : StringFormat("rischio %.1f%%", InpRiskPct),
                       allowed ? "" : " · NON opera: " + why));
   CheckLossLimits();
   if(!IsTester()) { LogEquity(); SendReport(); }
   return INIT_SUCCEEDED;
  }

void OnDeinit(const int reason) { EventKillTimer(); }

void OnTimer()
  {
   CheckLossLimits();
   ManagePositions();
   ScanSymbols();
   LogEquity();
   SendReport();
  }

void OnTick()
  {
   if(!IsTester()) return;
   static datetime lastMinute = 0;                 // nel tester: un controllo al minuto basta (stop e obiettivo sono sul server)
   datetime m = TimeCurrent() / 60;
   if(m == lastMinute) return;
   lastMinute = m;
   CheckLossLimits(); ManagePositions(); ScanSymbols();
  }

double OnTester()
  {
   double pf = TesterStatistics(STAT_PROFIT_FACTOR), dd = TesterStatistics(STAT_EQUITY_DDREL_PERCENT), trades = TesterStatistics(STAT_TRADES);
   if(trades < 20) return 0;
   return pf * (1.0 - MathMin(dd, 90) / 100.0);
  }
//+------------------------------------------------------------------+
