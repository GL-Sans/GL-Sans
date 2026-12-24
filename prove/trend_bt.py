"""Trend following (breakout di canale, stile Turtle / time-series momentum) su cambi giornalieri FRED.
Dati: solo chiusure giornaliere -> stop e uscite valutati in chiusura; ATR stimato da |variazione giornaliera|.
Costi: spread + swap stimati in percentuale del prezzo."""
import sys, numpy as np, pandas as pd

d = pd.read_csv(sys.argv[1], parse_dates=["Date"])
PAIRS = {"Euro": "EURUSD", "United Kingdom": "GBPUSD", "Japan": "USDJPY", "Australia": "AUDUSD",
         "Canada": "USDCAD", "Switzerland": "USDCHF", "New Zealand": "NZDUSD"}
SPREAD_PIPS = {"EURUSD": 1.2, "GBPUSD": 1.6, "USDJPY": 1.4, "AUDUSD": 1.4, "USDCAD": 1.8, "USDCHF": 1.8, "NZDUSD": 2.0}


def series(country):
    s = d[d.Country == country].set_index("Date")["Exchange rate"].dropna()
    s = s[s > 0]
    name = PAIRS[country]
    # FRED in questo dataset = valuta estera per 1 USD: per le coppie XXXUSD serve l'inverso
    if name.endswith("USD") and not name.startswith("USD"):
        s = 1.0 / s
    return name, s[s.index >= "1999-01-04"]


def run(px, name, entry_n=55, exit_n=20, stop_atr=2.0, swap_pips_day=0.3):
    pip = 0.01 if "JPY" in name else 0.0001
    c = px.values
    atr = pd.Series(np.abs(np.diff(c, prepend=c[0]))).rolling(20).mean().values * 1.25
    hi = pd.Series(c).rolling(entry_n).max().shift(1).values
    lo = pd.Series(c).rolling(entry_n).min().shift(1).values
    xhi = pd.Series(c).rolling(exit_n).max().shift(1).values
    xlo = pd.Series(c).rolling(exit_n).min().shift(1).values
    trades, pos = [], None
    for i in range(max(entry_n, 21), len(c)):
        if pos:
            dirn, ent, stop, t0, risk = pos
            hit_stop = (c[i] <= stop) if dirn > 0 else (c[i] >= stop)
            hit_exit = (c[i] < xlo[i]) if dirn > 0 else (c[i] > xhi[i])
            if hit_stop or hit_exit:
                days = (px.index[i] - px.index[t0]).days
                gross = (c[i] - ent) * dirn
                cost = (SPREAD_PIPS[name] + swap_pips_day * days) * pip
                trades.append(dict(pair=name, open=px.index[t0], close=px.index[i], dir=dirn, R=(gross - cost) / risk,
                                   pct=(gross - cost) / ent * 100, days=days, risk_pct=risk / ent * 100))
                pos = None
        if not pos and not np.isnan(atr[i]):
            if c[i] > hi[i]:
                pos = (1, c[i], c[i] - stop_atr * atr[i], i, stop_atr * atr[i])
            elif c[i] < lo[i]:
                pos = (-1, c[i], c[i] + stop_atr * atr[i], i, stop_atr * atr[i])
    return trades


def stats(t, label):
    if not len(t):
        return f"{label:<26} nessuna operazione"
    R = t.R.values
    w, l = R[R > 0], R[R <= 0]
    eq = np.cumsum(R)
    dd = np.max(np.maximum.accumulate(np.concatenate([[0], eq]))[1:] - eq) if len(eq) else 0
    pf = w.sum() / -l.sum() if l.sum() < 0 else float("inf")
    streak = m = 0
    for r in R:
        m = m + 1 if r <= 0 else 0
        streak = max(streak, m)
    return (f"{label:<26} oper. {len(R):4d}  vincenti {len(w) / len(R) * 100:4.0f}%  totale {R.sum():+7.1f}R  "
            f"media {R.mean():+.2f}R  PF {pf:4.2f}  ribasso max {dd:5.1f}R  perdite di fila {streak:2d}  durata media {t.days.mean():4.0f} g")


if __name__ == "__main__":
    allt = []
    for c in PAIRS:
        name, s = series(c)
        allt += run(s, name)
    T = pd.DataFrame(allt).sort_values("close")
    print("== Breakout 55 giorni, uscita 20 giorni, stop 2 ATR (regole Turtle), 1999-2026, costi inclusi ==")
    for p in PAIRS.values():
        print(stats(T[T.pair == p], p))
    print(stats(T, "PORTAFOGLIO 7 coppie"))
    for a, b in [("1999", "2008"), ("2009", "2017"), ("2018", "2026")]:
        print(stats(T[(T.close >= a) & (T.close <= b + "-12-31")], f"  periodo {a}-{b}"))
    print("\n== Robustezza (stesse coppie, altri parametri: se cambia tutto, il risultato è fortuna) ==")
    for en, ex, st in [(20, 10, 2.0), (50, 25, 2.0), (100, 50, 3.0), (55, 20, 3.0)]:
        tt = []
        for c in PAIRS:
            name, s = series(c)
            tt += run(s, name, en, ex, st)
        print(stats(pd.DataFrame(tt), f"entrata {en}/uscita {ex}/stop {st}"))
    print(f"\nRischio medio per operazione (distanza dello stop): {T.risk_pct.mean():.2f}% del prezzo")
    T.to_csv(sys.argv[2], index=False)
