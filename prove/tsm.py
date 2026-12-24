import sys, numpy as np, pandas as pd
sys.argv=[sys.argv[0], 'cambi_giornalieri.csv', '/dev/null']
import trend_bt as tb
# 1) sensibilità ai costi della regola Turtle
for sw, sp in [(0.0, 1.0), (0.0, 0.0)]:
    tt=[]
    for c in tb.PAIRS:
        n,s=tb.series(c); old=dict(tb.SPREAD_PIPS)
        if sp==0: tb.SPREAD_PIPS={k:0 for k in old}
        tt+=tb.run(s,n,swap_pips_day=sw); tb.SPREAD_PIPS=old
    T=pd.DataFrame(tt); print(tb.stats(T, f"Turtle swap {sw} spread x{sp}"))
    print(tb.stats(T[T.close>='2018'], "   solo 2018-2026"))
# 2) time-series momentum come nello studio (segno del rendimento a 12 mesi, ribilanciamento mensile, peso 1/volatilità)
rets={}
for c in tb.PAIRS:
    n,s=tb.series(c); m=s.resample('ME').last(); rets[n]=m.pct_change()
R=pd.DataFrame(rets)
vol=R.rolling(12).std()
sig=np.sign(R.rolling(12).apply(lambda x:(1+x).prod()-1)).shift(1)
w=(0.10/np.sqrt(12))/vol.shift(1)/len(R.columns)   # obiettivo 10% annuo di volatilità complessiva
cost=w.diff().abs()*0.0002
pr=(sig*w*R - cost).sum(axis=1).dropna(); pr=pr[pr.index>='2000-12-31']
def rep(x,l):
    ann=x.mean()*12*100; v=x.std()*np.sqrt(12)*100; eq=(1+x).cumprod(); dd=(1-eq/eq.cummax()).max()*100
    print(f"{l:<32} rendimento annuo {ann:+5.1f}%  volatilità {v:4.1f}%  Sharpe {ann/v:+.2f}  ribasso max {dd:4.1f}%")
rep(pr,"Momentum 12 mesi 2001-2026")
for a,b in [('2001','2008'),('2009','2017'),('2018','2026')]: rep(pr[a:b],f"  {a}-{b}")
