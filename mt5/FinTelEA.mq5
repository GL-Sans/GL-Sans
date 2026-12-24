//+------------------------------------------------------------------+
//| FinTel EA – trading automatico per MetaTrader 5 (Pepperstone)     |
//|                                                                  |
//| Strategia (dalla app FinTel Monitor):                            |
//|  - SWING: trigger sulla candela a 4 ore chiusa, trend dal        |
//|    giornaliero, conferma su 1 ora, livello chiave obbligatorio.  |
//|  - TECNICO: schema fisso a 10 controlli sul grafico a 1 ora      |
//|    (EMA 20/50/100/200, RSI, stocastico, MACD, volumi, candela,   |
//|    spazio fino al target) con contesto a 4 ore.                  |
//| Gestione: 40% al TP1 (stop a pareggio), 40% al TP2 (stop sul     |
//| TP1), resto al TP3. Stop e TP3 sono inviati al broker con        |
//| l'ordine, quindi restano attivi anche se il terminale si spegne. |
//|                                                                  |
//| Sicurezza: rischio fisso in % del capitale, limiti di perdita    |
//| giornaliera e settimanale, massimo operazioni per categoria e in |
//| totale, filtro spread, filtro notizie (calendario MT5), orari di |
//| negoziazione del broker, blocco sul conto reale finché non lo    |
//| autorizzi esplicitamente.                                        |
//|                                                                  |
//| Strumento a scopo informativo e di automazione: nessuna garanzia |
//| di profitto. Provalo prima nello Strategy Tester e su un conto   |
//| demo. Il trading con leva comporta un rischio elevato di perdita.|
//+------------------------------------------------------------------+
#property copyright "FinTel"
#property version   "1.00"
#property description "Trading automatico swing e tecnico con gestione del rischio e report verso la dashboard."

#include <Trade/Trade.mqh>

//--- profili di rischio
enum ENUM_FT_PROFILE
  {
   FT_PRUDENTE = 0,     // Prudente: poche operazioni, molto selezionate
   FT_EQUILIBRATO = 1,  // Equilibrato
   FT_DINAMICO = 2      // Dinamico: più operazioni, meno selezionate
  };

input group "Strumenti"
input string   InpSymbols          = "EURUSD,GBPUSD,USDJPY,AUDUSD,XAUUSD,XAGUSD,US500,NAS100,GER40,BTCUSD"; // Strumenti (nomi come nel Market Watch)

input group "Sicurezza"
input bool     InpTradingEnabled   = true;   // Trading attivo
input bool     InpAllowRealAccount = false;  // Consenti il trading sul conto REALE (prima prova sul demo!)
input double   InpRiskPct          = 0.5;    // Rischio per operazione (% del capitale se viene preso lo stop)
input double   InpMaxMarginPct     = 10.0;   // Margine massimo per operazione (% del capitale)
input int      InpMaxPerCategory   = 2;      // Operazioni aperte al massimo per categoria
input int      InpMaxOpen          = 6;      // Operazioni aperte al massimo in totale
input double   InpDailyLossPct     = 3.0;    // Perdita massima giornaliera (%): poi chiude e si ferma fino a domani
input double   InpWeeklyLossPct    = 6.0;    // Perdita massima settimanale (%): poi si ferma fino a lunedì
input double   InpMaxSpreadAtr     = 0.15;   // Spread massimo (frazione dell'ATR a 1 ora)
input int      InpMinutesBeforeClose = 30;   // Nessun nuovo ordine negli ultimi N minuti prima della chiusura del mercato

input group "Strategia"
input ENUM_FT_PROFILE InpProfile   = FT_PRUDENTE; // Profilo
input bool     InpSwing            = true;   // Segnali swing (4 ore + giornaliero)
input bool     InpTechnical        = true;   // Segnali tecnici (1 ora, 10 controlli)
input bool     InpNewsFilter       = true;   // Niente nuovi ordini vicino a notizie macro ad alto impatto
input int      InpNewsMinutes      = 30;     // Minuti prima/dopo la notizia
input int      InpSwingMaxDays     = 21;     // Durata massima di un'operazione swing (giorni)
input int      InpTechMaxHours     = 48;     // Durata massima di un'operazione tecnica (ore)

input group "Report e notifiche"
input string   InpReportUrl        = "";     // Indirizzo della dashboard (es. https://fintel-ea.<tuo>.workers.dev/api/report)
input string   InpReportKey        = "";     // Chiave di scrittura della dashboard
input int      InpReportMinutes    = 3;      // Ogni quanti minuti inviare il report
input bool     InpPush             = true;   // Notifiche push sull'app MetaTrader 5 del telefono
input long     InpMagic            = 20261224; // Numero identificativo delle operazioni dell'EA

//--- costanti
#define FT_MAXSYM 40
#define FT_GV     "FT."

//--- stato di ogni strumento
struct FtSymbol
  {
   string   name;
   string   category;
   string   base;
   string   quote;
   bool     ok;
   int      hEma20H1, hEma50H1, hEma100H1, hEma200H1, hRsiH1, hAtrH1, hStoH1, hMacdH1;
   int      hEma20H4, hEma50H4, hEma200H4, hRsiH4, hAtrH4;
   int      hEma50D1, hEma200D1, hRsiD1, hAtrD1;
   datetime lastH1, lastH4;
   datetime lastTech, lastSwing;
   int      lastSwingDir;
   string   note;
  };

FtSymbol g_sym[FT_MAXSYM];
int      g_nsym = 0;
CTrade   g_trade;
datetime g_lastReport = 0, g_lastEquityLog = 0;
bool     g_paused = false;
string   g_pauseReason = "";
datetime g_pauseUntil = 0;
double   g_dayStartEquity = 0, g_weekStartEquity = 0;
int      g_dayKey = -1, g_weekKey = -1;

//+------------------------------------------------------------------+
//| Utilità                                                          |
//+------------------------------------------------------------------+
string Trim(string s) { StringTrimLeft(s); StringTrimRight(s); return s; }

bool IsTester() { return (bool)MQLInfoInteger(MQL_TESTER); }

void Notify(string msg)
  {
   Print("FinTel: ", msg);
   if(InpPush && !IsTester())
      SendNotification(StringSubstr("FinTel: " + msg, 0, 255));
  }

string Upper(string s) { StringToUpper(s); return s; }

bool Contains(string hay, string needle) { return StringFind(Upper(hay), Upper(needle)) >= 0; }

//--- categoria dello strumento dal percorso del Market Watch e dal tipo di calcolo
string CategoryOf(string sym)
  {
   string path = SymbolInfoString(sym, SYMBOL_PATH);
   ENUM_SYMBOL_CALC_MODE mode = (ENUM_SYMBOL_CALC_MODE)SymbolInfoInteger(sym, SYMBOL_TRADE_CALC_MODE);
   if(Contains(path, "crypto") || Contains(sym, "BTC") || Contains(sym, "ETH")) return "Cripto";
   if(Contains(path, "metal") || Contains(sym, "XAU") || Contains(sym, "XAG") || Contains(sym, "XPT") || Contains(sym, "XPD")) return "Metalli";
   if(Contains(path, "energ") || Contains(path, "commod") || Contains(sym, "OIL") || Contains(sym, "BRENT") || Contains(sym, "WTI") || Contains(sym, "NATGAS")) return "Materie prime";
   if(Contains(path, "indic") || Contains(path, "index") || mode == SYMBOL_CALC_MODE_CFDINDEX) return "Indici";
   if(Contains(path, "share") || Contains(path, "stock") || Contains(path, "equit")) return "Azioni";
   if(mode == SYMBOL_CALC_MODE_FOREX || mode == SYMBOL_CALC_MODE_FOREX_NO_LEVERAGE) return "Forex";
   return "Altro";
  }

//--- potenziale minimo al TP2 (in %) per categoria, come nell'app
double MinMovePct(string cat, bool technical)
  {
   double base = 4.0;
   if(cat == "Forex") base = 0.8;
   else if(cat == "Metalli") base = 2.5;
   else if(cat == "Materie prime") base = 3.0;
   else if(cat == "Indici") base = 2.0;
   else if(cat == "Cripto") base = 4.0;
   double mult = (InpProfile == FT_PRUDENTE ? 1.25 : (InpProfile == FT_EQUILIBRATO ? 1.0 : 0.8));
   return base * mult * (technical ? 0.5 : 1.0);
  }

//--- legge un valore di un indicatore (shift 1 = ultima candela chiusa)
double Buf(int handle, int buffer, int shift)
  {
   double v[];
   if(handle == INVALID_HANDLE) return EMPTY_VALUE;
   if(CopyBuffer(handle, buffer, shift, 1, v) != 1) return EMPTY_VALUE;
   return v[0];
  }

bool Valid(double v) { return v != EMPTY_VALUE && MathIsValidNumber(v); }

//--- pivot (frattali): ultimi swing massimi e minimi confermati su rates[] in serie (0 = candela in corso)
int Swings(const MqlRates &r[], int n, int pivot, double &hiP[], int &hiI[], double &loP[], int &loI[])
  {
   ArrayResize(hiP, 0); ArrayResize(hiI, 0); ArrayResize(loP, 0); ArrayResize(loI, 0);
   // scorre dal più vecchio al più recente; esclude la candela in corso
   for(int i = n - 1 - pivot; i >= 1 + pivot; i--)
     {
      bool isH = true, isL = true;
      for(int j = 1; j <= pivot; j++)
        {
         if(!(r[i].high > r[i + j].high) || !(r[i].high >= r[i - j].high)) isH = false;
         if(!(r[i].low < r[i + j].low) || !(r[i].low <= r[i - j].low)) isL = false;
        }
      if(isH) { int k = ArraySize(hiP); ArrayResize(hiP, k + 1); ArrayResize(hiI, k + 1); hiP[k] = r[i].high; hiI[k] = i; }
      if(isL) { int k = ArraySize(loP); ArrayResize(loP, k + 1); ArrayResize(loI, k + 1); loP[k] = r[i].low; loI[k] = i; }
     }
   return ArraySize(hiP) + ArraySize(loP);
  }

//--- struttura: +1 massimi e minimi crescenti, -1 decrescenti, 0 laterale
int Structure(const double &hiP[], const double &loP[])
  {
   int nh = ArraySize(hiP), nl = ArraySize(loP);
   if(nh < 2 || nl < 2) return 0;
   bool hh = hiP[nh - 1] > hiP[nh - 2], hl = loP[nl - 1] > loP[nl - 2];
   if(hh && hl) return 1;
   if(!hh && !hl) return -1;
   return 0;
  }

//--- bias di un timeframe: medie (+1/-1) + struttura (+1/-1)
int Bias(string sym, ENUM_TIMEFRAMES tf, int hEma50, int hEma200, int pivot)
  {
   MqlRates r[];
   ArraySetAsSeries(r, true);
   int n = CopyRates(sym, tf, 0, 160, r);
   if(n < 60) return 0;
   double c = r[1].close, e50 = Buf(hEma50, 0, 1), e200 = Buf(hEma200, 0, 1);
   int emaBias = 0;
   if(Valid(e50) && Valid(e200))
     {
      if(c > e50 && e50 > e200) emaBias = 1;
      else if(c < e50 && e50 < e200) emaBias = -1;
     }
   double hp[], lp[]; int hi[], li[];
   Swings(r, n, pivot, hp, hi, lp, li);
   return emaBias + Structure(hp, lp);
  }

//+------------------------------------------------------------------+
//| Orari, spread, notizie                                           |
//+------------------------------------------------------------------+
//--- minuti alla chiusura della sessione di negoziazione corrente (-1 se chiusa)
int MinutesToClose(string sym)
  {
   MqlDateTime dt;
   datetime now = TimeCurrent();
   TimeToStruct(now, dt);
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
         if(t >= 86400)   // la sessione continua il giorno dopo: si somma la sessione successiva
           {
            ENUM_DAY_OF_WEEK nd = (ENUM_DAY_OF_WEEK)((dt.day_of_week + 1) % 7);
            datetime f2, t2;
            if(SymbolInfoSessionTrade(sym, nd, 0, f2, t2) && (int)f2 == 0) left += ((int)t2 == 0 ? 1440 : (int)t2 / 60);
           }
         return left;
        }
     }
   return -1;
  }

bool SpreadOk(int idx)
  {
   string sym = g_sym[idx].name;
   double atr = Buf(g_sym[idx].hAtrH1, 0, 1);
   double ask = SymbolInfoDouble(sym, SYMBOL_ASK), bid = SymbolInfoDouble(sym, SYMBOL_BID);
   if(!Valid(atr) || atr <= 0 || ask <= 0 || bid <= 0) return false;
   return (ask - bid) <= InpMaxSpreadAtr * atr;
  }

//--- notizia ad alto impatto entro ±InpNewsMinutes su una delle valute dello strumento
bool NewsBlackout(int idx, string &what)
  {
   what = "";
   if(!InpNewsFilter || IsTester()) return false;
   datetime now = TimeTradeServer();
   MqlCalendarValue vals[];
   string cur[3];
   cur[0] = g_sym[idx].base; cur[1] = g_sym[idx].quote; cur[2] = "USD";   // la Fed muove tutti i mercati
   for(int c = 0; c < 3; c++)
     {
      if(cur[c] == "" || (c == 2 && (cur[0] == "USD" || cur[1] == "USD"))) continue;
      if(CalendarValueHistory(vals, now - InpNewsMinutes * 60, now + InpNewsMinutes * 60, NULL, cur[c]) <= 0) continue;
      for(int i = 0; i < ArraySize(vals); i++)
        {
         MqlCalendarEvent ev;
         if(!CalendarEventById(vals[i].event_id, ev)) continue;
         if(ev.importance != CALENDAR_IMPORTANCE_HIGH) continue;
         what = cur[c] + " " + ev.name + " alle " + TimeToString(vals[i].time, TIME_MINUTES);
         return true;
        }
     }
   return false;
  }

//+------------------------------------------------------------------+
//| Segnale                                                          |
//+------------------------------------------------------------------+
struct FtSignal
  {
   bool   valid;
   int    dir;        // +1 long, -1 short
   string type;       // "swing" o "tecnico"
   string reason;
   double entry, sl, tp1, tp2, tp3, score;
  };

//--- livelli: stop oltre la struttura del timeframe di riferimento, TP a 1,5R / 2,5R / liquidità o 4R
void Levels(int dir, double entry, const MqlRates &r[], int n, double atr, double atrBig, const double &poolsHi[], const double &poolsLo[],
            double slMinAtr, double slMaxAtr, double tp3R, FtSignal &s)
  {
   double hp[], lp[]; int hi[], li[];
   Swings(r, n, 3, hp, hi, lp, li);
   double strct;
   if(dir > 0)
     {
      double best = -1;
      for(int k = MathMax(0, ArraySize(lp) - 6); k < ArraySize(lp); k++) if(lp[k] < entry && (best < 0 || lp[k] > best)) best = lp[k];
      strct = best < 0 ? entry - 2 * atr : best;
      for(int k = 1; k <= 3; k++) strct = MathMin(strct, r[k].low);
      strct -= 0.3 * atr;
     }
   else
     {
      double best = -1;
      for(int k = MathMax(0, ArraySize(hp) - 6); k < ArraySize(hp); k++) if(hp[k] > entry && (best < 0 || hp[k] < best)) best = hp[k];
      strct = best < 0 ? entry + 2 * atr : best;
      for(int k = 1; k <= 3; k++) strct = MathMax(strct, r[k].high);
      strct += 0.3 * atr;
     }
   double dist = MathAbs(entry - strct);
   dist = MathMax(dist, slMinAtr * atr);
   dist = MathMin(dist, MathMax(slMaxAtr * atr, atrBig));
   s.entry = entry;
   s.sl  = entry - dir * dist;
   s.tp1 = entry + dir * 1.5 * dist;
   s.tp2 = entry + dir * 2.5 * dist;
   double liq = -1;
   if(dir > 0) { for(int k = 0; k < ArraySize(poolsHi); k++) { double x = poolsHi[k]; if(x - s.tp2 > 0.3 * atr && x - entry <= 6 * dist && (liq < 0 || x < liq)) liq = x; } }
   else        { for(int k = 0; k < ArraySize(poolsLo); k++) { double x = poolsLo[k]; if(s.tp2 - x > 0.3 * atr && entry - x <= 6 * dist && (liq < 0 || x > liq)) liq = x; } }
   s.tp3 = liq > 0 ? liq - dir * 0.15 * atr : entry + dir * tp3R * dist;
  }

//--- SWING sul 4 ore chiuso
bool EvalSwing(int idx, FtSignal &s)
  {
   s.valid = false;
   string sym = g_sym[idx].name;
   MqlRates r4[], rd[];
   ArraySetAsSeries(r4, true); ArraySetAsSeries(rd, true);
   int n4 = CopyRates(sym, PERIOD_H4, 0, 300, r4), nd = CopyRates(sym, PERIOD_D1, 0, 260, rd);
   if(n4 < 120 || nd < 60) return false;
   double atr4 = Buf(g_sym[idx].hAtrH4, 0, 1), atrD = Buf(g_sym[idx].hAtrD1, 0, 1), rsi4 = Buf(g_sym[idx].hRsiH4, 0, 1), rsiD = Buf(g_sym[idx].hRsiD1, 0, 1);
   if(!Valid(atr4) || !Valid(atrD) || !Valid(rsi4)) return false;
   int biasD = Bias(sym, PERIOD_D1, g_sym[idx].hEma50D1, g_sym[idx].hEma200D1, 2);
   int bias4 = Bias(sym, PERIOD_H4, g_sym[idx].hEma50H4, g_sym[idx].hEma200H4, 3);
   int bias1 = Bias(sym, PERIOD_H1, g_sym[idx].hEma50H1, g_sym[idx].hEma200H1, 3);
   // livelli chiave: swing a 4 ore e giornalieri, medie giornaliere
   double hp4[], lp4[], hpd[], lpd[]; int hi4[], li4[], hid[], lid[];
   Swings(r4, n4, 3, hp4, hi4, lp4, li4);
   Swings(rd, nd, 2, hpd, hid, lpd, lid);
   double keys[]; ArrayResize(keys, 0);
   for(int k = MathMax(0, ArraySize(hp4) - 8); k < ArraySize(hp4); k++) { int z = ArraySize(keys); ArrayResize(keys, z + 1); keys[z] = hp4[k]; }
   for(int k = MathMax(0, ArraySize(lp4) - 8); k < ArraySize(lp4); k++) { int z = ArraySize(keys); ArrayResize(keys, z + 1); keys[z] = lp4[k]; }
   for(int k = MathMax(0, ArraySize(hpd) - 8); k < ArraySize(hpd); k++) { int z = ArraySize(keys); ArrayResize(keys, z + 1); keys[z] = hpd[k]; }
   for(int k = MathMax(0, ArraySize(lpd) - 8); k < ArraySize(lpd); k++) { int z = ArraySize(keys); ArrayResize(keys, z + 1); keys[z] = lpd[k]; }
   double e = Buf(g_sym[idx].hEma200D1, 0, 1); if(Valid(e)) { int z = ArraySize(keys); ArrayResize(keys, z + 1); keys[z] = e; }
   e = Buf(g_sym[idx].hEma50D1, 0, 1);         if(Valid(e)) { int z = ArraySize(keys); ArrayResize(keys, z + 1); keys[z] = e; }

   // swing confermati prima dell'ultima candela chiusa
   double lastHi = -1, lastLo = -1;
   for(int k = ArraySize(hp4) - 1; k >= 0; k--) if(hi4[k] > 2) { lastHi = hp4[k]; break; }
   for(int k = ArraySize(lp4) - 1; k >= 0; k--) if(li4[k] > 2) { lastLo = lp4[k]; break; }
   int prevStruct = Structure(hp4, lp4);
   MqlRates c = r4[1], p = r4[2];
   double body = MathAbs(c.close - c.open), lw = MathMin(c.open, c.close) - c.low, uw = c.high - MathMax(c.open, c.close);
   double rsiMin = rsi4, rsiMax = rsi4;
   for(int k = 2; k <= 4; k++) { double v = Buf(g_sym[idx].hRsiH4, 0, k); if(Valid(v)) { rsiMin = MathMin(rsiMin, v); rsiMax = MathMax(rsiMax, v); } }

   int bestDir = 0; double bestScore = 0; string bestWhy = "", bestKind = ""; double bestLevel = 0;
   for(int t = 0; t < 4; t++)
     {
      int dir = 0; string kind = ""; double w = 0, level = 0; bool atKey = false;
      if(t == 0 && lastHi > 0 && p.close <= lastHi && lastHi < c.close && c.close - c.open > 0.3 * atr4)
        { dir = 1; level = lastHi; w = prevStruct < 0 ? 2.5 : 2.0; kind = prevStruct < 0 ? "inversione rialzista" : "rottura del massimo precedente"; }
      if(t == 1 && lastLo > 0 && p.close >= lastLo && lastLo > c.close && c.open - c.close > 0.3 * atr4)
        { dir = -1; level = lastLo; w = prevStruct > 0 ? 2.5 : 2.0; kind = prevStruct > 0 ? "inversione ribassista" : "rottura del minimo precedente"; }
      if(t == 2)
        {
         for(int k = 0; k < ArraySize(keys); k++)
            if(MathAbs(c.low - keys[k]) <= 0.35 * atr4 && c.close > keys[k] && c.close > c.open && (lw > 1.2 * body || c.close > p.high) && rsiMin < 40)
              { dir = 1; level = keys[k]; w = 2.0; kind = "rimbalzo su un supporto chiave"; atKey = true; break; }
        }
      if(t == 3)
        {
         for(int k = 0; k < ArraySize(keys); k++)
            if(MathAbs(c.high - keys[k]) <= 0.35 * atr4 && c.close < keys[k] && c.close < c.open && (uw > 1.2 * body || c.close < p.low) && rsiMax > 60)
              { dir = -1; level = keys[k]; w = 2.0; kind = "respinto da una resistenza chiave"; atKey = true; break; }
        }
      if(dir == 0) continue;
      // filtri di prudenza
      if(biasD * dir <= -1) { g_sym[idx].note = "swing scartato: trend giornaliero contrario"; continue; }
      if(Valid(rsiD) && ((dir > 0 && rsiD > 70) || (dir < 0 && rsiD < 30))) { g_sym[idx].note = "swing scartato: giornaliero già " + (dir > 0 ? "ipercomprato" : "ipervenduto"); continue; }
      double score = w;
      string why = kind + " (4 ore)";
      if(biasD * dir >= 1) { score += 1.5; why += ", trend giornaliero concorde"; }
      if(bias4 * dir >= 1) { score += 1.0; why += ", trend 4 ore concorde"; } else if(bias4 * dir <= -1) score -= 1.0;
      if(bias1 * dir >= 1) score += 0.5;
      if(!atKey) for(int k = 0; k < ArraySize(keys); k++) if(MathAbs(level - keys[k]) <= 0.5 * atr4) { atKey = true; break; }
      if(atKey) { score += 1.0; why += ", livello chiave"; }
      if((dir > 0 && rsi4 > 75) || (dir < 0 && rsi4 < 25)) score -= 1.0;
      double e20 = Buf(g_sym[idx].hEma20H4, 0, 1), e50 = Buf(g_sym[idx].hEma50H4, 0, 1);
      if(Valid(e20) && Valid(e50) && (e20 - e50) * dir > 0) score += 0.5;
      double vs = 0; for(int k = 2; k <= 21; k++) vs += (double)r4[k].tick_volume;
      if(vs > 0 && (double)c.tick_volume > 1.3 * vs / 20.0) { score += 0.5; why += ", volumi in aumento"; }
      if(!atKey) { g_sym[idx].note = "swing in osservazione: manca un livello chiave"; continue; }
      double need = (InpProfile == FT_PRUDENTE ? 6.0 : (InpProfile == FT_EQUILIBRATO ? 5.5 : 5.0));
      if(score < need) { g_sym[idx].note = StringFormat("swing in osservazione: punteggio %.1f su %.1f", score, need); continue; }
      if(score > bestScore) { bestScore = score; bestDir = dir; bestWhy = why; bestKind = kind; bestLevel = level; }
     }
   if(bestDir == 0) return false;
   double entry = bestDir > 0 ? SymbolInfoDouble(sym, SYMBOL_ASK) : SymbolInfoDouble(sym, SYMBOL_BID);
   double poolsHi[], poolsLo[];
   ArrayCopy(poolsHi, hpd); ArrayCopy(poolsHi, hp4, ArraySize(poolsHi));
   ArrayCopy(poolsLo, lpd); ArrayCopy(poolsLo, lp4, ArraySize(poolsLo));
   Levels(bestDir, entry, r4, n4, atr4, atrD, poolsHi, poolsLo, 1.5, 4.0, 4.0, s);
   double movePct = MathAbs(s.tp2 - entry) / entry * 100.0, need = MinMovePct(g_sym[idx].category, false);
   if(movePct < need) { g_sym[idx].note = StringFormat("swing scartato: potenziale %.2f%% sotto il minimo %.2f%%", movePct, need); return false; }
   s.valid = true; s.dir = bestDir; s.type = "swing"; s.reason = bestWhy; s.score = bestScore;
   return true;
  }

//--- TECNICO: schema a 10 controlli sull'1 ora chiuso
bool EvalTechnical(int idx, FtSignal &s)
  {
   s.valid = false;
   string sym = g_sym[idx].name;
   MqlRates r[], r4[], rd[];
   ArraySetAsSeries(r, true); ArraySetAsSeries(r4, true); ArraySetAsSeries(rd, true);
   int n = CopyRates(sym, PERIOD_H1, 0, 300, r), n4 = CopyRates(sym, PERIOD_H4, 0, 300, r4), nd = CopyRates(sym, PERIOD_D1, 0, 260, rd);
   if(n < 220 || n4 < 60 || nd < 30) return false;
   double A = Buf(g_sym[idx].hAtrH1, 0, 1), e20 = Buf(g_sym[idx].hEma20H1, 0, 1), e50 = Buf(g_sym[idx].hEma50H1, 0, 1), e100 = Buf(g_sym[idx].hEma100H1, 0, 1), e200 = Buf(g_sym[idx].hEma200H1, 0, 1);
   double rsi = Buf(g_sym[idx].hRsiH1, 0, 1), rsiP = Buf(g_sym[idx].hRsiH1, 0, 2);
   double k = Buf(g_sym[idx].hStoH1, 0, 1), d = Buf(g_sym[idx].hStoH1, 1, 1), kP = Buf(g_sym[idx].hStoH1, 0, 2);
   double mh = Buf(g_sym[idx].hMacdH1, 0, 1) - Buf(g_sym[idx].hMacdH1, 1, 1), mhP = Buf(g_sym[idx].hMacdH1, 0, 2) - Buf(g_sym[idx].hMacdH1, 1, 2);
   if(!Valid(A) || !Valid(e20) || !Valid(e50) || !Valid(e100) || !Valid(rsi) || !Valid(k)) return false;
   double f20 = Buf(g_sym[idx].hEma20H4, 0, 1), f50 = Buf(g_sym[idx].hEma50H4, 0, 1);
   double price = r[1].close;
   double hp4[], lp4[], hpd[], lpd[]; int hi4[], li4[], hid[], lid[];
   Swings(r4, n4, 3, hp4, hi4, lp4, li4);
   Swings(rd, nd, 2, hpd, hid, lpd, lid);
   double ratio = (InpProfile == FT_PRUDENTE ? 0.9 : (InpProfile == FT_EQUILIBRATO ? 0.75 : 0.6));
   int bestDir = 0, bestScore = -1, bestMax = 0; string bestWhy = ""; double bestLevel = 0;
   for(int dir = 1; dir >= -1; dir -= 2)
     {
      bool L = dir > 0;
      int score = 0, mx = 0;
      bool m1 = (e20 - e50) * dir > 0 && (e50 - e100) * dir > 0;                         mx++; if(m1) score++;
      if(Valid(e200)) { mx++; if((price - e200) * dir > 0) score++; }
      bool m3 = Valid(f50) && Valid(f20) && (price - f50) * dir > 0 && (f20 - f50) * dir > 0;  mx++; if(m3) score++;
      double r2 = Buf(g_sym[idx].hRsiH1, 0, 2), r3 = Buf(g_sym[idx].hRsiH1, 0, 3), r4v = Buf(g_sym[idx].hRsiH1, 0, 4);
      double rmin = MathMin(r2, MathMin(r3, r4v)), rmax = MathMax(r2, MathMax(r3, r4v));
      bool m4 = L ? ((rsi >= 50 && rsi <= 70 && rsi > rsiP) || (rmin < 40 && rsi > 45 && rsi > rsiP))
                  : ((rsi <= 50 && rsi >= 30 && rsi < rsiP) || (rmax > 60 && rsi < 55 && rsi < rsiP));
      mx++; if(m4) score++;
      bool cross = false, extreme = false;
      for(int j = 1; j <= 3; j++)
        {
         double kj = Buf(g_sym[idx].hStoH1, 0, j), dj = Buf(g_sym[idx].hStoH1, 1, j), kj1 = Buf(g_sym[idx].hStoH1, 0, j + 1), dj1 = Buf(g_sym[idx].hStoH1, 1, j + 1);
         if((kj - dj) * dir > 0 && (kj1 - dj1) * dir <= 0) cross = true;
        }
      for(int j = 1; j <= 6; j++) { double kj = Buf(g_sym[idx].hStoH1, 0, j); if(L ? kj < 30 : kj > 70) extreme = true; }
      bool m5 = (k - d) * dir > 0 && (k - kP) * dir > 0 && (L ? k < 80 : k > 20) && (cross || extreme); mx++; if(m5) score++;
      // punto d'ingresso: rimbalzo sulle medie o rottura degli estremi delle ultime 20 ore
      double lowest = MathMin(r[1].low, MathMin(r[2].low, r[3].low)), highest = MathMax(r[1].high, MathMax(r[2].high, r[3].high));
      double ref = L ? MathMax(e20, e50) : MathMin(e20, e50);
      bool pull = L ? (lowest <= ref + 0.3 * A && lowest >= MathMin(e20, e50) - 0.8 * A && r[1].close > e20)
                    : (highest >= ref - 0.3 * A && highest <= MathMax(e20, e50) + 0.8 * A && r[1].close < e20);
      double ext = L ? -1e100 : 1e100;
      for(int j = 2; j <= 21; j++) ext = L ? MathMax(ext, r[j].high) : MathMin(ext, r[j].low);
      bool brk = (r[1].close - ext) * dir > 0 && (r[2].close - ext) * dir <= 0;
      string trig = brk ? (L ? "rottura del massimo delle ultime 20 ore" : "rottura del minimo delle ultime 20 ore")
                        : (pull ? (L ? "rimbalzo sulle medie 20/50" : "respinto dalle medie 20/50") : "");
      mx++; if(trig != "") score++;
      double vs = 0; for(int j = 2; j <= 21; j++) vs += (double)r[j].tick_volume;
      if(vs > 0) { mx++; if((double)r[1].tick_volume > 1.2 * vs / 20.0) score++; }
      if(Valid(mh) && Valid(mhP)) { mx++; if(mh * dir > 0 && (mh - mhP) * dir > 0) score++; }
      double rng = r[1].high - r[1].low;
      bool m9 = (r[1].close - r[1].open) * dir > 0 && rng > 0 && MathAbs(r[1].close - r[1].open) >= 0.4 * rng; mx++; if(m9) score++;
      double stopDist = MathMax(1.5 * A, MathAbs(price - (L ? lowest : highest)) + 0.3 * A);
      double obst = -1;
      for(int j = 0; j < (L ? ArraySize(hp4) : ArraySize(lp4)); j++) { double x = L ? hp4[j] : lp4[j]; if((x - price) * dir > 0.2 * A && (obst < 0 || MathAbs(x - price) < MathAbs(obst - price))) obst = x; }
      for(int j = 0; j < (L ? ArraySize(hpd) : ArraySize(lpd)); j++) { double x = L ? hpd[j] : lpd[j]; if((x - price) * dir > 0.2 * A && (obst < 0 || MathAbs(x - price) < MathAbs(obst - price))) obst = x; }
      bool m10 = obst < 0 || MathAbs(obst - price) >= 1.5 * stopDist; mx++; if(m10) score++;
      bool required = trig != "" && m10 && (InpProfile == FT_PRUDENTE ? (m1 && m3) : (m1 || m3));
      int need = (int)MathCeil(mx * ratio);
      if(!required || score < need) continue;
      if(score > bestScore) { bestScore = score; bestMax = mx; bestDir = dir; bestWhy = trig; bestLevel = brk ? ext : ref; }
     }
   if(bestDir == 0) { g_sym[idx].note = "schema tecnico incompleto"; return false; }
   double entry = bestDir > 0 ? SymbolInfoDouble(sym, SYMBOL_ASK) : SymbolInfoDouble(sym, SYMBOL_BID);
   double atr4 = Buf(g_sym[idx].hAtrH4, 0, 1); if(!Valid(atr4)) atr4 = 2 * A;
   double poolsHi[], poolsLo[];
   ArrayCopy(poolsHi, hp4); ArrayCopy(poolsHi, hpd, ArraySize(poolsHi));
   ArrayCopy(poolsLo, lp4); ArrayCopy(poolsLo, lpd, ArraySize(poolsLo));
   Levels(bestDir, entry, r, n, A, atr4, poolsHi, poolsLo, 1.5, 4.0, 3.5, s);
   double movePct = MathAbs(s.tp2 - entry) / entry * 100.0, need = MinMovePct(g_sym[idx].category, true);
   if(movePct < need) { g_sym[idx].note = StringFormat("tecnico scartato: potenziale %.2f%% sotto il minimo %.2f%%", movePct, need); return false; }
   s.valid = true; s.dir = bestDir; s.type = "tecnico"; s.score = bestScore;
   s.reason = StringFormat("%s (1 ora), schema %d/%d", bestWhy, bestScore, bestMax);
   return true;
  }

//+------------------------------------------------------------------+
//| Limiti e dimensione dell'operazione                              |
//+------------------------------------------------------------------+
int CountOpen(string category, string &sameSymbol, string base, string quote, bool &currencyClash)
  {
   int total = 0, inCat = 0;
   currencyClash = false; sameSymbol = "";
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t == 0 || PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      string ps = PositionGetString(POSITION_SYMBOL);
      total++;
      if(CategoryOf(ps) == category) inCat++;
      if(category == "Forex")
        {
         string b = SymbolInfoString(ps, SYMBOL_CURRENCY_BASE), q = SymbolInfoString(ps, SYMBOL_CURRENCY_PROFIT);
         if(b == base || b == quote || q == base || q == quote) currencyClash = true;
        }
      if(sameSymbol == "" ) sameSymbol = ps;
     }
   return inCat * 1000 + total;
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
   lots = MathFloor(lots / step) * step;
   if(lots > mx) lots = mx;
   if(lots < mn) return 0;
   return NormalizeDouble(lots, 8);
  }

//--- lotti in base al rischio (% del capitale fino allo stop) e al margine massimo per operazione
double LotsFor(string sym, int dir, double entry, double sl, string &why)
  {
   why = "";
   double equity = AccountInfoDouble(ACCOUNT_EQUITY);
   double riskMoney = equity * InpRiskPct / 100.0, lossPerLot = 0;
   ENUM_ORDER_TYPE ot = dir > 0 ? ORDER_TYPE_BUY : ORDER_TYPE_SELL;
   if(!OrderCalcProfit(ot, sym, 1.0, entry, sl, lossPerLot) || lossPerLot >= 0) { why = "impossibile calcolare la perdita allo stop"; return 0; }
   lossPerLot = -lossPerLot;
   double lots = riskMoney / lossPerLot;
   double marginPerLot = 0;
   if(OrderCalcMargin(ot, sym, 1.0, entry, marginPerLot) && marginPerLot > 0)
     {
      double maxLots = equity * InpMaxMarginPct / 100.0 / marginPerLot;
      if(lots > maxLots) lots = maxLots;
      double free = AccountInfoDouble(ACCOUNT_MARGIN_FREE);
      if(lots * marginPerLot > free * 0.9) lots = free * 0.9 / marginPerLot;
     }
   double norm = NormalizeLots(sym, lots);
   if(norm <= 0)
     {
      double mn = SymbolInfoDouble(sym, SYMBOL_VOLUME_MIN);
      // il lotto minimo rischierebbe troppo rispetto al limite: meglio non entrare
      if(mn * lossPerLot <= riskMoney * 1.5) norm = mn;
      else { why = StringFormat("il lotto minimo (%.2f) rischierebbe %.2f %s, oltre il limite", mn, mn * lossPerLot, AccountInfoString(ACCOUNT_CURRENCY)); return 0; }
     }
   return norm;
  }

//+------------------------------------------------------------------+
//| Apertura e gestione delle posizioni                              |
//+------------------------------------------------------------------+
string Gv(ulong ticket, string field) { return FT_GV + IntegerToString((long)ticket) + "." + field; }

bool TradingAllowed(string &why)
  {
   why = "";
   if(!InpTradingEnabled) { why = "trading disattivato nelle impostazioni"; return false; }
   if(!IsTester() && AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_REAL && !InpAllowRealAccount)
     { why = "conto reale: abilita «Consenti il trading sul conto REALE» quando sei pronto"; return false; }
   if(!IsTester() && (!TerminalInfoInteger(TERMINAL_TRADE_ALLOWED) || !MQLInfoInteger(MQL_TRADE_ALLOWED))) { why = "trading algoritmico disattivato nel terminale"; return false; }
   if(g_paused) { why = g_pauseReason; return false; }
   return true;
  }

void TryOpen(int idx, FtSignal &s)
  {
   string sym = g_sym[idx].name, why;
   if(!TradingAllowed(why)) { g_sym[idx].note = "segnale " + s.type + " non eseguito: " + why; return; }
   if(HasPosition(sym)) return;
   int left = MinutesToClose(sym);
   if(left >= 0 && left < InpMinutesBeforeClose) { g_sym[idx].note = "segnale non eseguito: mercato in chiusura"; return; }
   if(left < 0 && !IsTester()) { g_sym[idx].note = "segnale non eseguito: mercato chiuso"; return; }
   if(!SpreadOk(idx)) { g_sym[idx].note = "segnale non eseguito: spread troppo alto"; return; }
   string news;
   if(NewsBlackout(idx, news)) { g_sym[idx].note = "segnale non eseguito: notizia ad alto impatto (" + news + ")"; return; }
   string ss; bool clash;
   int cnt = CountOpen(g_sym[idx].category, ss, g_sym[idx].base, g_sym[idx].quote, clash);
   int inCat = cnt / 1000, tot = cnt % 1000;
   if(inCat >= InpMaxPerCategory) { g_sym[idx].note = "segnale non eseguito: già " + IntegerToString(inCat) + " operazioni in " + g_sym[idx].category; return; }
   if(tot >= InpMaxOpen) { g_sym[idx].note = "segnale non eseguito: già " + IntegerToString(tot) + " operazioni aperte"; return; }
   if(clash) { g_sym[idx].note = "segnale non eseguito: valuta già esposta su un'altra coppia"; return; }
   // distanza minima dello stop richiesta dal broker
   double point = SymbolInfoDouble(sym, SYMBOL_POINT);
   long stopsLevel = SymbolInfoInteger(sym, SYMBOL_TRADE_STOPS_LEVEL);
   if(MathAbs(s.entry - s.sl) < (stopsLevel + 5) * point) { g_sym[idx].note = "segnale non eseguito: stop troppo vicino"; return; }
   double lots = LotsFor(sym, s.dir, s.entry, s.sl, why);
   if(lots <= 0) { g_sym[idx].note = "segnale non eseguito: " + why; return; }
   int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   double sl = NormalizeDouble(s.sl, digits), tp = NormalizeDouble(s.tp3, digits);
   g_trade.SetTypeFillingBySymbol(sym);
   string cmt = (s.type == "swing" ? "FT swing " : "FT tec ") + (s.dir > 0 ? "L" : "S");
   bool ok = s.dir > 0 ? g_trade.Buy(lots, sym, 0, sl, tp, cmt) : g_trade.Sell(lots, sym, 0, sl, tp, cmt);
   if(!ok || (g_trade.ResultRetcode() != TRADE_RETCODE_DONE && g_trade.ResultRetcode() != TRADE_RETCODE_PLACED))
     {
      g_sym[idx].note = "ordine rifiutato dal broker: " + g_trade.ResultRetcodeDescription();
      Notify(sym + ": ordine rifiutato (" + g_trade.ResultRetcodeDescription() + ")");
      return;
     }
   // ricava il ticket della posizione appena aperta
   ulong ticket = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t != 0 && PositionGetInteger(POSITION_MAGIC) == InpMagic && PositionGetString(POSITION_SYMBOL) == sym) { ticket = t; break; }
     }
   if(ticket != 0)
     {
      GlobalVariableSet(Gv(ticket, "tp1"), s.tp1);
      GlobalVariableSet(Gv(ticket, "tp2"), s.tp2);
      GlobalVariableSet(Gv(ticket, "stage"), 0);
      GlobalVariableSet(Gv(ticket, "lots"), lots);
      GlobalVariableSet(Gv(ticket, "risk"), MathAbs(s.entry - s.sl));
      GlobalVariableSet(Gv(ticket, "tech"), s.type == "tecnico" ? 1 : 0);
     }
   if(s.type == "swing") { g_sym[idx].lastSwing = TimeCurrent(); g_sym[idx].lastSwingDir = s.dir; }
   else g_sym[idx].lastTech = TimeCurrent();
   g_sym[idx].note = "aperta " + (s.dir > 0 ? "LONG" : "SHORT") + " " + s.type + ": " + s.reason;
   Notify(StringFormat("%s %s %s %.2f lotti a %s · SL %s · TP1 %s · TP2 %s · TP3 %s · %s", s.dir > 0 ? "LONG" : "SHORT", sym, s.type, lots,
                       DoubleToString(s.entry, digits), DoubleToString(sl, digits), DoubleToString(s.tp1, digits), DoubleToString(s.tp2, digits),
                       DoubleToString(tp, digits), s.reason));
  }

//--- TP1/TP2 con chiusure parziali, stop a pareggio e sul TP1, scadenza
void ManagePositions()
  {
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t == 0 || PositionGetInteger(POSITION_MAGIC) != InpMagic) continue;
      string sym = PositionGetString(POSITION_SYMBOL);
      long type = PositionGetInteger(POSITION_TYPE);
      int dir = type == POSITION_TYPE_BUY ? 1 : -1;
      double open = PositionGetDouble(POSITION_PRICE_OPEN), vol = PositionGetDouble(POSITION_VOLUME), tp = PositionGetDouble(POSITION_TP);
      double price = dir > 0 ? SymbolInfoDouble(sym, SYMBOL_BID) : SymbolInfoDouble(sym, SYMBOL_ASK);
      datetime opened = (datetime)PositionGetInteger(POSITION_TIME);
      int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
      if(!GlobalVariableCheck(Gv(t, "tp1"))) continue;    // posizione aperta a mano o da una versione precedente
      double tp1 = GlobalVariableGet(Gv(t, "tp1")), tp2 = GlobalVariableGet(Gv(t, "tp2")), lots0 = GlobalVariableGet(Gv(t, "lots"));
      int stage = (int)GlobalVariableGet(Gv(t, "stage"));
      bool tech = GlobalVariableGet(Gv(t, "tech")) > 0.5;
      // scadenza
      long maxSec = tech ? (long)InpTechMaxHours * 3600 : (long)InpSwingMaxDays * 86400;
      if((long)(TimeCurrent() - opened) > maxSec && MinutesToClose(sym) != -1)
        {
         if(g_trade.PositionClose(t)) Notify(sym + ": operazione chiusa per scadenza");
         continue;
        }
      if(stage == 0 && (price - tp1) * dir >= 0)
        {
         double part = NormalizeLots(sym, lots0 * 0.4);
         if(part > 0 && part < vol) g_trade.PositionClosePartial(t, part);
         GlobalVariableSet(Gv(t, "stage"), 1);       // la parziale si fa una sola volta
         stage = 1;
         Notify(sym + ": TP1 raggiunto, chiuso il 40% e stop a pareggio");
        }
      else if(stage == 1 && (price - tp2) * dir >= 0)
        {
         double part = NormalizeLots(sym, lots0 * 0.4);
         if(part > 0 && part < vol) g_trade.PositionClosePartial(t, part);
         GlobalVariableSet(Gv(t, "stage"), 2);
         stage = 2;
         Notify(sym + ": TP2 raggiunto, chiuso un altro 40% e stop sul TP1");
        }
      // stop protettivo: a pareggio dopo il TP1, sul TP1 dopo il TP2 (ritentato finché il broker lo accetta)
      if(stage >= 1 && PositionSelectByTicket(t))
        {
         double want = NormalizeDouble(stage == 1 ? open : tp1, digits), cur = PositionGetDouble(POSITION_SL);
         double point = SymbolInfoDouble(sym, SYMBOL_POINT);
         bool better = cur == 0 || (want - cur) * dir > point / 2;
         double gap = (price - want) * dir;
         if(better && gap > (SymbolInfoInteger(sym, SYMBOL_TRADE_STOPS_LEVEL) + 2) * point) g_trade.PositionModify(t, want, PositionGetDouble(POSITION_TP));
        }
     }
   // pulizia delle variabili delle posizioni chiuse
   for(int g = GlobalVariablesTotal() - 1; g >= 0; g--)
     {
      string nm = GlobalVariableName(g);
      if(StringFind(nm, FT_GV) != 0 || StringFind(nm, ".tp1") < 0) continue;
      string tk = StringSubstr(nm, StringLen(FT_GV), StringFind(nm, ".tp1") - StringLen(FT_GV));
      ulong ticket = (ulong)StringToInteger(tk);
      if(ticket > 0 && !PositionSelectByTicket(ticket))
        {
         string f[6] = {"tp1", "tp2", "stage", "lots", "risk", "tech"};
         for(int k = 0; k < 6; k++) GlobalVariableDel(Gv(ticket, f[k]));
        }
     }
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

//--- limiti di perdita giornaliera e settimanale
void CheckLossLimits()
  {
   MqlDateTime dt; TimeToStruct(TimeCurrent(), dt);
   double eq = AccountInfoDouble(ACCOUNT_EQUITY);
   int dayKey = dt.year * 1000 + dt.day_of_year;
   int weekKey = dt.year * 100 + (dt.day_of_year - dt.day_of_week + 7) / 7;
   if(dayKey != g_dayKey) { g_dayKey = dayKey; g_dayStartEquity = eq; if(g_paused && StringFind(g_pauseReason, "giornaliera") >= 0) { g_paused = false; g_pauseReason = ""; } }
   if(weekKey != g_weekKey) { g_weekKey = weekKey; g_weekStartEquity = eq; if(g_paused) { g_paused = false; g_pauseReason = ""; } }
   if(g_paused) return;
   if(g_dayStartEquity > 0 && eq <= g_dayStartEquity * (1 - InpDailyLossPct / 100.0))
     {
      g_paused = true; g_pauseReason = StringFormat("perdita giornaliera massima raggiunta (%.1f%%): pausa fino a domani", InpDailyLossPct);
      CloseAll(g_pauseReason);
     }
   else if(g_weekStartEquity > 0 && eq <= g_weekStartEquity * (1 - InpWeeklyLossPct / 100.0))
     {
      g_paused = true; g_pauseReason = StringFormat("perdita settimanale massima raggiunta (%.1f%%): pausa fino a lunedì", InpWeeklyLossPct);
      CloseAll(g_pauseReason);
     }
  }

//+------------------------------------------------------------------+
//| Report per la dashboard (file locale + invio alla dashboard)     |
//+------------------------------------------------------------------+
string J(string s)
  {
   StringReplace(s, "\\", "\\\\"); StringReplace(s, "\"", "\\\""); StringReplace(s, "\n", " "); StringReplace(s, "\r", " "); StringReplace(s, "\t", " ");
   return "\"" + s + "\"";
  }
string N(double v, int d = 2) { if(!MathIsValidNumber(v)) return "null"; return DoubleToString(v, d); }

//--- leva effettiva dello strumento: valore nominale di 1 lotto / margine di 1 lotto
double EffectiveLeverage(string sym)
  {
   double price = SymbolInfoDouble(sym, SYMBOL_ASK), margin = 0, value = 0;
   if(price <= 0 || !OrderCalcMargin(ORDER_TYPE_BUY, sym, 1.0, price, margin) || margin <= 0) return 0;
   if(!OrderCalcProfit(ORDER_TYPE_BUY, sym, 1.0, price, price * 1.01, value) || value <= 0) return 0;
   return value * 100.0 / margin;   // valore nominale (1% = value) diviso margine
  }

void LogEquity()
  {
   if(TimeCurrent() - g_lastEquityLog < 900) return;
   g_lastEquityLog = TimeCurrent();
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
   string cur = AccountInfoString(ACCOUNT_CURRENCY), why;
   bool allowed = TradingAllowed(why);
   string js = "{";
   js += "\"version\":\"1.00\",\"ts\":" + IntegerToString((long)TimeCurrent()) + ",\"ts_utc\":" + IntegerToString((long)TimeGMT());
   js += ",\"account\":{\"login\":" + J(StringSubstr(IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN)), 0, 3) + "•••") + ",\"server\":" + J(AccountInfoString(ACCOUNT_SERVER)) +
         ",\"company\":" + J(AccountInfoString(ACCOUNT_COMPANY)) + ",\"currency\":" + J(cur) +
         ",\"mode\":" + J(AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_REAL ? "reale" : "demo") +
         ",\"balance\":" + N(AccountInfoDouble(ACCOUNT_BALANCE)) + ",\"equity\":" + N(AccountInfoDouble(ACCOUNT_EQUITY)) +
         ",\"margin\":" + N(AccountInfoDouble(ACCOUNT_MARGIN)) + ",\"free_margin\":" + N(AccountInfoDouble(ACCOUNT_MARGIN_FREE)) +
         ",\"margin_level\":" + N(AccountInfoDouble(ACCOUNT_MARGIN_LEVEL)) + ",\"leverage\":" + IntegerToString(AccountInfoInteger(ACCOUNT_LEVERAGE)) +
         ",\"stopout\":" + N(AccountInfoDouble(ACCOUNT_MARGIN_SO_SO)) + "}";
   js += ",\"status\":{\"trading\":" + (allowed ? "true" : "false") + ",\"reason\":" + J(why) + ",\"paused\":" + (g_paused ? "true" : "false") +
         ",\"day_start_equity\":" + N(g_dayStartEquity) + ",\"week_start_equity\":" + N(g_weekStartEquity) + "}";
   js += ",\"settings\":{\"profile\":" + J(InpProfile == FT_PRUDENTE ? "prudente" : (InpProfile == FT_EQUILIBRATO ? "equilibrato" : "dinamico")) +
         ",\"risk_pct\":" + N(InpRiskPct) + ",\"max_margin_pct\":" + N(InpMaxMarginPct) + ",\"max_per_category\":" + IntegerToString(InpMaxPerCategory) +
         ",\"max_open\":" + IntegerToString(InpMaxOpen) + ",\"daily_loss_pct\":" + N(InpDailyLossPct) + ",\"weekly_loss_pct\":" + N(InpWeeklyLossPct) +
         ",\"swing_max_days\":" + IntegerToString(InpSwingMaxDays) + ",\"tech_max_hours\":" + IntegerToString(InpTechMaxHours) +
         ",\"magic\":" + IntegerToString(InpMagic) + "}";
   // strumenti
   js += ",\"symbols\":[";
   for(int i = 0; i < g_nsym; i++)
     {
      if(i > 0) js += ",";
      string s = g_sym[i].name;
      int d = (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
      js += "{\"name\":" + J(s) + ",\"ok\":" + (g_sym[i].ok ? "true" : "false") + ",\"category\":" + J(g_sym[i].category) +
            ",\"bid\":" + N(SymbolInfoDouble(s, SYMBOL_BID), d) + ",\"spread\":" + N(SymbolInfoDouble(s, SYMBOL_ASK) - SymbolInfoDouble(s, SYMBOL_BID), d) +
            ",\"leverage\":" + N(EffectiveLeverage(s), 0) + ",\"minutes_to_close\":" + IntegerToString(MinutesToClose(s)) +
            ",\"swap_long\":" + N(SymbolInfoDouble(s, SYMBOL_SWAP_LONG)) + ",\"swap_short\":" + N(SymbolInfoDouble(s, SYMBOL_SWAP_SHORT)) +
            ",\"swap_3day\":" + IntegerToString(SymbolInfoInteger(s, SYMBOL_SWAP_ROLLOVER3DAYS)) + ",\"note\":" + J(g_sym[i].note) + "}";
     }
   js += "]";
   // posizioni aperte (tutte quelle del conto, con il segno di quelle dell'EA)
   js += ",\"positions\":[";
   int np = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
     {
      ulong t = PositionGetTicket(i);
      if(t == 0) continue;
      string s = PositionGetString(POSITION_SYMBOL);
      int d = (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
      bool ea = PositionGetInteger(POSITION_MAGIC) == InpMagic;
      double vol = PositionGetDouble(POSITION_VOLUME), open = PositionGetDouble(POSITION_PRICE_OPEN), margin = 0;
      long type = PositionGetInteger(POSITION_TYPE);
      OrderCalcMargin(type == POSITION_TYPE_BUY ? ORDER_TYPE_BUY : ORDER_TYPE_SELL, s, vol, open, margin);
      double value = 0; OrderCalcProfit(ORDER_TYPE_BUY, s, vol, open, open * 1.01, value);
      if(np++ > 0) js += ",";
      js += "{\"ticket\":" + IntegerToString((long)t) + ",\"symbol\":" + J(s) + ",\"category\":" + J(CategoryOf(s)) + ",\"ea\":" + (ea ? "true" : "false") +
            ",\"dir\":" + J(type == POSITION_TYPE_BUY ? "LONG" : "SHORT") + ",\"volume\":" + N(vol) + ",\"open_time\":" + IntegerToString(PositionGetInteger(POSITION_TIME)) +
            ",\"open\":" + N(open, d) + ",\"price\":" + N(PositionGetDouble(POSITION_PRICE_CURRENT), d) + ",\"sl\":" + N(PositionGetDouble(POSITION_SL), d) +
            ",\"tp\":" + N(PositionGetDouble(POSITION_TP), d) + ",\"profit\":" + N(PositionGetDouble(POSITION_PROFIT)) + ",\"swap\":" + N(PositionGetDouble(POSITION_SWAP)) +
            ",\"margin\":" + N(margin) + ",\"notional\":" + N(value * 100.0) + ",\"comment\":" + J(PositionGetString(POSITION_COMMENT));
      if(ea && GlobalVariableCheck(Gv(t, "tp1")))
         js += ",\"tp1\":" + N(GlobalVariableGet(Gv(t, "tp1")), d) + ",\"tp2\":" + N(GlobalVariableGet(Gv(t, "tp2")), d) +
               ",\"stage\":" + IntegerToString((int)GlobalVariableGet(Gv(t, "stage"))) + ",\"risk_dist\":" + N(GlobalVariableGet(Gv(t, "risk")), d) +
               ",\"type\":" + J(GlobalVariableGet(Gv(t, "tech")) > 0.5 ? "tecnico" : "swing") +
               ",\"expires\":" + IntegerToString((long)PositionGetInteger(POSITION_TIME) + (GlobalVariableGet(Gv(t, "tech")) > 0.5 ? (long)InpTechMaxHours * 3600 : (long)InpSwingMaxDays * 86400));
      js += "}";
     }
   js += "]";
   // storico degli ultimi 365 giorni (movimenti di cassa e operazioni)
   js += ",\"deals\":[";
   int nd = 0;
   if(HistorySelect(TimeCurrent() - 365 * 86400, TimeCurrent() + 3600))
     {
      int total = HistoryDealsTotal();
      int from = MathMax(0, total - 1500);
      for(int i = from; i < total; i++)
        {
         ulong t = HistoryDealGetTicket(i);
         if(t == 0) continue;
         long type = HistoryDealGetInteger(t, DEAL_TYPE);
         string s = HistoryDealGetString(t, DEAL_SYMBOL);
         int d = s == "" ? 2 : (int)SymbolInfoInteger(s, SYMBOL_DIGITS);
         if(nd++ > 0) js += ",";
         js += "{\"ticket\":" + IntegerToString((long)t) + ",\"position\":" + IntegerToString(HistoryDealGetInteger(t, DEAL_POSITION_ID)) +
               ",\"time\":" + IntegerToString(HistoryDealGetInteger(t, DEAL_TIME)) + ",\"symbol\":" + J(s) + ",\"category\":" + J(s == "" ? "" : CategoryOf(s)) +
               ",\"type\":" + IntegerToString(type) + ",\"entry\":" + IntegerToString(HistoryDealGetInteger(t, DEAL_ENTRY)) +
               ",\"ea\":" + (HistoryDealGetInteger(t, DEAL_MAGIC) == InpMagic ? "true" : "false") +
               ",\"volume\":" + N(HistoryDealGetDouble(t, DEAL_VOLUME)) + ",\"price\":" + N(HistoryDealGetDouble(t, DEAL_PRICE), d) +
               ",\"profit\":" + N(HistoryDealGetDouble(t, DEAL_PROFIT)) + ",\"commission\":" + N(HistoryDealGetDouble(t, DEAL_COMMISSION)) +
               ",\"swap\":" + N(HistoryDealGetDouble(t, DEAL_SWAP)) + ",\"fee\":" + N(HistoryDealGetDouble(t, DEAL_FEE)) +
               ",\"comment\":" + J(HistoryDealGetString(t, DEAL_COMMENT)) + "}";
        }
     }
   js += "]";
   // calendario economico dei prossimi 7 giorni (notizie medie e alte sulle valute degli strumenti)
   js += ",\"calendar\":[";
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
               if(nc++ > 0) js += ",";
               js += "{\"time\":" + IntegerToString((long)vals[v].time) + ",\"currency\":" + J(cs[c]) + ",\"event\":" + J(ev.name) +
                     ",\"importance\":" + IntegerToString((int)ev.importance) + "}";
              }
           }
        }
     }
   js += "]";
   js += ",\"equity\":" + EquityJson();
   js += "}";
   return js;
  }

void SendReport()
  {
   if(TimeCurrent() - g_lastReport < InpReportMinutes * 60) return;
   g_lastReport = TimeCurrent();
   string js = BuildReport();
   int h = FileOpen("FinTel_report.json", FILE_WRITE | FILE_TXT | FILE_ANSI, 0, CP_UTF8);
   if(h != INVALID_HANDLE) { FileWriteString(h, js); FileClose(h); }
   if(InpReportUrl == "" || IsTester()) return;
   char data[], res[];
   string resHeaders;
   int len = StringToCharArray(js, data, 0, WHOLE_ARRAY, CP_UTF8);
   if(len > 0) ArrayResize(data, len - 1);     // toglie il terminatore
   string headers = "Content-Type: application/json\r\nX-Key: " + InpReportKey + "\r\n";
   ResetLastError();
   int code = WebRequest("POST", InpReportUrl, headers, 15000, data, res, resHeaders);
   if(code != 200)
     {
      int err = GetLastError();
      if(code == -1 && err == 4014)
         Print("FinTel: aggiungi ", InpReportUrl, " in Strumenti > Opzioni > Expert Advisor > «Consenti WebRequest per gli URL elencati»");
      else
         Print("FinTel: invio del report non riuscito (", code, ", errore ", err, ")");
     }
  }

//+------------------------------------------------------------------+
//| Ciclo principale                                                 |
//+------------------------------------------------------------------+
void ScanSymbols()
  {
   for(int i = 0; i < g_nsym; i++)
     {
      if(!g_sym[i].ok) continue;
      string sym = g_sym[i].name;
      datetime h1 = iTime(sym, PERIOD_H1, 0), h4 = iTime(sym, PERIOD_H4, 0);
      if(h1 == 0) continue;
      FtSignal s;
      s.valid = false;
      if(InpSwing && h4 != g_sym[i].lastH4 && h4 != 0)
        {
         bool first = g_sym[i].lastH4 == 0;
         g_sym[i].lastH4 = h4;
         if(!first && !(g_sym[i].lastSwingDir != 0 && TimeCurrent() - g_sym[i].lastSwing < 48 * 3600) && EvalSwing(i, s)) TryOpen(i, s);
        }
      if(InpTechnical && h1 != g_sym[i].lastH1)
        {
         bool first = g_sym[i].lastH1 == 0;
         g_sym[i].lastH1 = h1;
         if(!first && TimeCurrent() - g_sym[i].lastTech >= 4 * 3600 && !HasPosition(sym))
           {
            FtSignal t;
            t.valid = false;
            if(EvalTechnical(i, t)) TryOpen(i, t);
           }
        }
     }
  }

bool InitSymbol(string name, FtSymbol &s)
  {
   s.name = name; s.ok = false; s.note = ""; s.lastH1 = 0; s.lastH4 = 0; s.lastTech = 0; s.lastSwing = 0; s.lastSwingDir = 0;
   if(!SymbolSelect(name, true)) { Print("FinTel: strumento non trovato: ", name, " (controlla il nome nel Market Watch)"); s.category = "?"; return false; }
   s.category = CategoryOf(name);
   s.base = SymbolInfoString(name, SYMBOL_CURRENCY_BASE);
   s.quote = SymbolInfoString(name, SYMBOL_CURRENCY_PROFIT);
   s.hEma20H1 = iMA(name, PERIOD_H1, 20, 0, MODE_EMA, PRICE_CLOSE);  s.hEma50H1 = iMA(name, PERIOD_H1, 50, 0, MODE_EMA, PRICE_CLOSE);
   s.hEma100H1 = iMA(name, PERIOD_H1, 100, 0, MODE_EMA, PRICE_CLOSE); s.hEma200H1 = iMA(name, PERIOD_H1, 200, 0, MODE_EMA, PRICE_CLOSE);
   s.hRsiH1 = iRSI(name, PERIOD_H1, 14, PRICE_CLOSE);                 s.hAtrH1 = iATR(name, PERIOD_H1, 14);
   s.hStoH1 = iStochastic(name, PERIOD_H1, 14, 3, 3, MODE_SMA, STO_LOWHIGH);
   s.hMacdH1 = iMACD(name, PERIOD_H1, 12, 26, 9, PRICE_CLOSE);
   s.hEma20H4 = iMA(name, PERIOD_H4, 20, 0, MODE_EMA, PRICE_CLOSE);  s.hEma50H4 = iMA(name, PERIOD_H4, 50, 0, MODE_EMA, PRICE_CLOSE);
   s.hEma200H4 = iMA(name, PERIOD_H4, 200, 0, MODE_EMA, PRICE_CLOSE);
   s.hRsiH4 = iRSI(name, PERIOD_H4, 14, PRICE_CLOSE);                 s.hAtrH4 = iATR(name, PERIOD_H4, 14);
   s.hEma50D1 = iMA(name, PERIOD_D1, 50, 0, MODE_EMA, PRICE_CLOSE);  s.hEma200D1 = iMA(name, PERIOD_D1, 200, 0, MODE_EMA, PRICE_CLOSE);
   s.hRsiD1 = iRSI(name, PERIOD_D1, 14, PRICE_CLOSE);                 s.hAtrD1 = iATR(name, PERIOD_D1, 14);
   if(s.hEma20H1 == INVALID_HANDLE || s.hAtrH1 == INVALID_HANDLE || s.hStoH1 == INVALID_HANDLE || s.hMacdH1 == INVALID_HANDLE || s.hAtrD1 == INVALID_HANDLE)
     { Print("FinTel: indicatori non disponibili per ", name); return false; }
   s.ok = true;
   return true;
  }

int OnInit()
  {
   g_trade.SetExpertMagicNumber(InpMagic);
   g_trade.SetDeviationInPoints(30);
   string parts[];
   int n = StringSplit(InpSymbols, ',', parts);
   g_nsym = 0;
   for(int i = 0; i < n && g_nsym < FT_MAXSYM; i++)
     {
      string nm = Trim(parts[i]);
      if(nm == "") continue;
      InitSymbol(nm, g_sym[g_nsym]);
      g_nsym++;
     }
   if(InpRiskPct <= 0 || InpRiskPct > 5) { Print("FinTel: rischio per operazione fuori dai limiti (0-5%)"); return INIT_PARAMETERS_INCORRECT; }
   EventSetTimer(10);
   string why;
   bool allowed = TradingAllowed(why);
   Notify(StringFormat("avviato su %d strumenti, profilo %s, rischio %.2f%% per operazione%s", g_nsym,
                       InpProfile == FT_PRUDENTE ? "prudente" : (InpProfile == FT_EQUILIBRATO ? "equilibrato" : "dinamico"), InpRiskPct,
                       allowed ? "" : " · NON opera: " + why));
   CheckLossLimits();
   LogEquity();
   g_lastReport = 0;
   SendReport();
   return INIT_SUCCEEDED;
  }

void Rel(int h) { if(h != INVALID_HANDLE && h != 0) IndicatorRelease(h); }

void OnDeinit(const int reason)
  {
   EventKillTimer();
   for(int i = 0; i < g_nsym; i++)
     {
      Rel(g_sym[i].hEma20H1); Rel(g_sym[i].hEma50H1); Rel(g_sym[i].hEma100H1); Rel(g_sym[i].hEma200H1); Rel(g_sym[i].hRsiH1); Rel(g_sym[i].hAtrH1);
      Rel(g_sym[i].hStoH1); Rel(g_sym[i].hMacdH1); Rel(g_sym[i].hEma20H4); Rel(g_sym[i].hEma50H4); Rel(g_sym[i].hEma200H4); Rel(g_sym[i].hRsiH4);
      Rel(g_sym[i].hAtrH4); Rel(g_sym[i].hEma50D1); Rel(g_sym[i].hEma200D1); Rel(g_sym[i].hRsiD1); Rel(g_sym[i].hAtrD1);
     }
  }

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
   // nello Strategy Tester il timer è meno frequente: la gestione gira anche sui tick
   if(IsTester()) { CheckLossLimits(); ManagePositions(); ScanSymbols(); }
  }

//--- riepilogo per l'ottimizzazione nello Strategy Tester: profit factor penalizzato dal ribasso
double OnTester()
  {
   double pf = TesterStatistics(STAT_PROFIT_FACTOR), dd = TesterStatistics(STAT_EQUITY_DDREL_PERCENT), trades = TesterStatistics(STAT_TRADES);
   if(trades < 20) return 0;
   return pf * (1.0 - MathMin(dd, 90) / 100.0);
  }
//+------------------------------------------------------------------+
