# Prove sul passato

Script Python usati per decidere la strategia (dicembre 2026).

| Script | Cosa prova | Risultato |
|---|---|---|
| `trend_bt.py` | Trend following con le regole Turtle (rottura a 55 giorni, uscita a 20, stop a 2 volte la volatilità) su 7 coppie, 1999-2026 | −55R totale, −163R dal 2018: scartato |
| `tsm.py` | Momentum a 12 mesi come nello studio di Moskowitz, Ooi, Pedersen (2012), solo sul forex | +6,6% annuo fino al 2008, poi circa −1% annuo: scartato |
| `spike.py` | Operazione contraria dopo un picco, 7 varianti, EURUSD 1 ora apr 2017 - feb 2018 | solo la variante con conferma è positiva: +3,6R su 36 operazioni |
| `euro.py` | La variante scelta in euro, con 100 € e 0,01 lotti | da 100 € a 105,71 € in 10 mesi, minimo 97,31 € |

Come rifarle:

```bash
pip install pandas backtesting
curl -o cambi_giornalieri.csv https://raw.githubusercontent.com/datasets/exchange-rates/main/data/daily.csv
python trend_bt.py cambi_giornalieri.csv operazioni_trend.csv
python tsm.py
python spike.py
python euro.py
```

Limiti: i cambi giornalieri della Federal Reserve hanno solo i prezzi di chiusura, quindi stop e uscite sono controllati in chiusura e la volatilità è stimata; gli swap sono stimati (0,3 pip al giorno). I dati orari con volumi coprono solo 10 mesi di EURUSD.
