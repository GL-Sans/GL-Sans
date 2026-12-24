import numpy as np, pandas as pd, backtesting.test as t
d=t.EURUSD; o,h,l,c,v=[d[k].values for k in ['Open','High','Low','Close','Volume']]
rng=h-l; atr=pd.Series(rng).rolling(14).mean().shift(1).values; vav=pd.Series(v).rolling(20).mean().shift(1).values
eq=100.0; curve=[eq]; stops=[]; pnl=[]; pip_eur=0.1/1.18   # 0,01 lotti: 0,10 $ a pip (EURUSD ~1,18 nel 2017-18)
for i in range(30,len(c)-8):
    body=c[i]-o[i]
    if not(rng[i]>=2.5*atr[i] and rng[i]<5*atr[i] and abs(body)>=0.6*rng[i] and v[i]>=1.5*vav[i]): continue
    dirn=-np.sign(body)
    if (dirn<0 and h[i+1]>h[i]) or (dirn>0 and l[i+1]<l[i]): continue
    j=i+2; ent=o[j]; stop=(h[i] if dirn<0 else l[i])-dirn*0.5*atr[i]; tgt=ent+dirn*0.38*abs(body)
    if (tgt-ent)*dirn<=0 or (ent-stop)*dirn<=0: continue
    out=None
    for k in range(j,j+6):
        if (dirn<0 and h[k]>=stop) or (dirn>0 and l[k]<=stop): out=-abs(ent-stop); break
        if (dirn<0 and l[k]<=tgt) or (dirn>0 and h[k]>=tgt): out=abs(tgt-ent); break
    if out is None: out=(c[j+5]-ent)*dirn
    p=(out/0.0001-1.2)*pip_eur; eq+=p; curve.append(eq); stops.append(abs(ent-stop)/0.0001); pnl.append(p)
pnl=np.array(pnl); cv=np.array(curve)
print(f"operazioni {len(pnl)}  stop medio {np.mean(stops):.0f} pip (max {np.max(stops):.0f}) = {np.mean(stops)*pip_eur:.2f} € a operazione (max {np.max(stops)*pip_eur:.2f} €)")
print(f"guadagno medio {pnl[pnl>0].mean():+.2f} €  perdita media {pnl[pnl<=0].mean():+.2f} €  totale {pnl.sum():+.2f} € in 10 mesi")
print(f"conto: 100 € -> {cv[-1]:.2f} €  minimo toccato {cv.min():.2f} €  ribasso max {(np.maximum.accumulate(cv)-cv).max():.2f} €")
