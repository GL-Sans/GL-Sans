import numpy as np, pandas as pd, backtesting.test as t
d=t.EURUSD.copy(); pip=0.0001
o,h,l,c,v=[d[k].values for k in ['Open','High','Low','Close','Volume']]
rng=h-l; atr=pd.Series(rng).rolling(14).mean().shift(1).values; vav=pd.Series(v).rolling(20).mean().shift(1).values
def test(k_lo, k_hi, vol_k, retr, stop_buf, max_bars=6, cost=1.2, confirm=False):
    res=[]; retr_any=0; n=0
    for i in range(30,len(c)-max_bars-2):
        body=c[i]-o[i]
        if not(rng[i]>=k_lo*atr[i] and rng[i]<k_hi*atr[i] and abs(body)>=0.6*rng[i] and v[i]>=vol_k*vav[i]): continue
        dirn=-np.sign(body)          # operazione contraria
        j=i+1
        if confirm:                  # conferma: la candela dopo non prosegue oltre l'estremo del picco
            if (dirn<0 and h[j]>h[i]) or (dirn>0 and l[j]<l[i]): continue
            j=i+2
        ent=o[j]; ext=h[i] if dirn<0 else l[i]
        stop=ext-dirn*stop_buf*atr[i]; tgt=ent+dirn*retr*abs(body)
        risk=abs(ent-stop); out=None; n+=1
        # quanto ritraccia comunque nelle 6 ore (domanda "succede al 99%?")
        seg=slice(j,j+max_bars)
        best=(ent-l[seg].min()) if dirn<0 else (h[seg].max()-ent)
        if best>=0.3*abs(body): retr_any+=1
        for k in range(j,j+max_bars):
            if (dirn<0 and h[k]>=stop) or (dirn>0 and l[k]<=stop): out=-risk; break
            if (dirn<0 and l[k]<=tgt) or (dirn>0 and h[k]>=tgt): out=abs(tgt-ent); break
        if out is None: out=(c[j+max_bars-1]-ent)*dirn
        res.append((out-cost*pip)/risk if risk>0 else 0)
    R=np.array(res)
    if not len(R): return f"nessun picco"
    w=R[R>0]; lo=R[R<=0]; pf=w.sum()/-lo.sum() if lo.sum()<0 else 99
    return f"picchi {n:3d} | ritraccia ≥30% entro 6 ore: {retr_any/n*100:3.0f}% | oper. vincenti {len(w)/len(R)*100:3.0f}% | totale {R.sum():+5.1f}R | media {R.mean():+.2f}R | PF {pf:.2f}"
print("EURUSD 1 ora, apr 2017 - feb 2018, costo 1,2 pip")
for args,lab in [((2.5,5,1.5,0.38,0.5),"base: picco 2,5-5 ATR, volumi 1,5x, target 38%"),
                 ((2.5,5,1.5,0.38,0.5,6,1.2,True),"+ conferma (la candela dopo non prosegue)"),
                 ((2.0,5,1.3,0.38,0.5),"picco più piccolo 2-5 ATR"),
                 ((3.0,6,2.0,0.38,0.5),"picco grande 3-6 ATR, volumi 2x"),
                 ((2.5,5,1.5,0.25,0.5),"target più vicino 25%"),
                 ((2.5,5,1.5,0.5,0.3),"target 50%, stop stretto"),
                 ((5,99,1.5,0.38,0.5),"solo 'corse' oltre 5 ATR (da evitare?)")]:
    print(f"{lab:<46} {test(*args)}")
