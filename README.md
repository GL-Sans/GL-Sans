# FinTel EA – trading automatico su MetaTrader 5 + dashboard

Tutto gratuito: l'EA gira nel tuo MetaTrader 5 (Pepperstone), la dashboard gira su Cloudflare (piano gratuito).

```
MetaTrader 5 + FinTelEA  ──(ogni 3 min, report)──▶  Cloudflare Worker + KV  ──▶  dashboard sul telefono/PC
        │
        └── notifiche push sull'app MetaTrader 5 del telefono
```

## Cosa c'è

| Cartella | Contenuto |
|---|---|
| `mt5/FinTelEA.mq5` | Expert Advisor 2.02: operazione contraria dopo un picco di prezzo e volumi (vedi *La strategia*), stop e obiettivo già sul server del broker, filtri notizie dal calendario MT5, limiti di rischio per conti piccoli, report verso la dashboard |
| `dashboard/index.html` | Dashboard in italiano: capitale, timeline delle operazioni (vinte/perse/aperte), costi (commissioni, swap), leva e margine, limiti di perdita, posizioni aperte, scadenziario (notizie, triplo swap, chiusure, scadenze delle operazioni), report mensile, per strumento e per categoria |
| `dashboard/worker.js` | Servizio Cloudflare: riceve il report dall'EA, fa girare il motore cTrader ogni 5 minuti, pagina di configurazione `/setup` (protetto da due chiavi) |
| `dashboard/motore.js`, `dashboard/ctrader.js` | Motore 3.00 sempre acceso: stessa strategia dell'EA su un conto cTrader, notifiche su dashboard e Telegram |

## La strategia (versione 2.0)

1. **Picco:** una candela a 1 ora ampia 2–5 volte la media delle ore precedenti, con corpo pieno e volumi almeno 1,5 volte la media.
2. **Niente "corsa":** se il picco supera 5 volte la media il prezzo spesso non torna indietro, quindi l'EA non entra.
3. **Conferma:** l'ora successiva non deve superare l'estremo del picco.
4. **Entrata contraria**, obiettivo al 38% del picco, stop oltre l'estremo del picco, chiusura comunque dopo 6 ore.
5. **Notizie (solo dal vivo):** niente ordini nei 30 minuti prima di una notizia ad alto impatto, chiusura delle posizioni 10 minuti prima; niente operazioni contrarie dopo decisioni sui tassi o conferenze delle banche centrali (per 3 ore) né dopo sorprese oltre il 50% rispetto alle attese.

X.com non è usato: leggere i post dai programmi oggi è a pagamento, e leggere il sito senza permesso viola le sue regole. Al suo posto, l'EA riconosce le notizie improvvise dai picchi anomali di prezzo e volumi.

**Prova sul passato** (EURUSD 1 ora, aprile 2017 – febbraio 2018, costo 1,2 pip): 36 operazioni, 67% vincenti, +3,6R, profit factor 1,50. Con 100 € e 0,01 lotti: stop medio 24 pip (circa 2 €, al massimo 5,18 €), da 100 € a 105,71 € in 10 mesi, minimo toccato 97,31 €. **È un campione piccolo su una sola coppia**: va confermato sul conto demo.

**Prova nello Strategy Tester di MetaTrader 5** (dati Pepperstone, *OHLC su M1*, 100 €, 0,01 lotti, dicembre 2026):

| 2020 – oggi, ampiezza minima 2,5 | Profitto | Profit factor | Operazioni |
|---|---|---|---|
| EURUSD | −34,28 € | 0,79 | 246 |
| GBPUSD | +41,19 € | 1,31 | 207 |
| USDJPY | +0,11 € | 1,00 | 156 |

Su GBPUSD, per avere circa 1 operazione a settimana, sono state provate tre ampiezze minime, ciascuna su due periodi separati:

| GBPUSD | 2020–2022 | 2023–oggi |
|---|---|---|
| ampiezza 2,5 (prima) | +7,28 € · PF 1,08 · 107 op. | +18,47 € · PF 1,33 · 95 op. |
| ampiezza 2,2 | +21,70 € · PF 1,19 | +18,81 € · PF 1,26 · 123 op. |
| **ampiezza 2,0 (scelta)** | **+20,14 € · PF 1,16 · 174 op.** | **+27,87 € · PF 1,35 · 153 op.** |
| ampiezza 2,0 e volumi 1,2 | +12,49 € · PF 1,08 · 214 op. | +25,43 € · PF 1,21 · 230 op. |

Per questo dalla versione 2.02 l'EA lavora solo su **GBPUSD** con ampiezza minima **2,0**.

Il trend following è stato provato e scartato: sulle 7 coppie principali dal 1999 al 2026 ha perso 55R, e dal 2018 163R. Sul solo forex non funziona più dal 2009.

## 1. Installare l'EA (5 minuti)

1. In MetaTrader 5: **File → Apri cartella dati → MQL5 → Experts**, copia lì `FinTelEA.mq5`.
2. Apri **MetaEditor** (F4), apri il file e premi **Compila** (F7). Deve dire *0 errori*. Se ci sono errori mandami il testo.
3. **Strumenti → Opzioni → Expert Advisor**:
   - spunta *Consenti il trading algoritmico*;
   - spunta *Consenti WebRequest per gli URL elencati* e aggiungi `https://fintel-mt5.plannerconcorsi.workers.dev`.
4. **Strumenti → Opzioni → Notifiche**: spunta *Abilita notifiche push* e inserisci il tuo MetaQuotes ID (lo trovi nell'app MetaTrader 5 del telefono: *Impostazioni → Messaggi*).
5. Apri un grafico qualsiasi (es. GBPUSD H1) e trascina sopra **FinTelEA**. Nella scheda *Parametri di input* inserisci indirizzo e chiave di scrittura che trovi in `CHIAVI-PRIVATE.txt`.
6. Controlla i nomi degli strumenti: devono essere identici a quelli del tuo *Market Watch* (es. su alcuni conti Pepperstone l'oro è `XAUUSD`, su altri `XAUUSD.a`). Gli strumenti non trovati appaiono con ⚠ nella dashboard.

**Sul conto reale l'EA non opera** finché non metti *Consenti il trading sul conto REALE = true*. Prima usalo sul demo, con lo stesso capitale che userai dal vivo (100 €).

## 2. La dashboard

Apri il link in `CHIAVI-PRIVATE.txt` sul telefono (una volta sola: la chiave resta salvata). Puoi aggiungerla alla schermata Home dal menu del browser. Si aggiorna da sola ogni 2 minuti. *Vedi un esempio* mostra dati finti per capire com'è fatta.

## 3. Percorso consigliato prima dei soldi veri

1. **Strategy Tester** (Ctrl+R): EA FinTelEA, parametro *Strumenti* = GBPUSD, grafico H1, *OHLC su M1*, deposito 100 €, almeno 2 anni. Nel tester i filtri notizie sono spenti (il calendario MT5 non funziona nel passato), quindi provi solo la regola del picco.
2. **Conto demo Pepperstone** con 100 € per 4–8 settimane: è l'unico modo per provare anche i filtri notizie. Nella dashboard le operazioni sono divise tra *picco* e *picco con notizia*, così vedi quale funziona meglio.
3. **Conto reale da 100 €** solo se il demo conferma il test.

## 4. Farlo girare 24 ore su 24: il motore su Cloudflare (cTrader)

L'EA funziona solo con MetaTrader 5 aperto. Per avere un sistema **sempre acceso a computer spento e gratis** c'è il motore 3.00, che gira sul Worker `fintel-mt5` di Cloudflare ogni 5 minuti e opera su un conto **cTrader** di Pepperstone tramite l'API ufficiale cTrader Open API.

```
Cloudflare (ogni 5 min) ──WebSocket──▶ cTrader Open API (conto Pepperstone)
        │
        ├──▶ dashboard (stesso formato del report dell'EA + elenco notifiche)
        └──▶ Telegram (operazioni aperte/chiuse, limiti, problemi)
```

- **Stessa strategia dell'EA 2.03**: GBPUSD a 1 ora, picco 2–5 volte la media con volumi almeno 1,5 volte, conferma all'ora dopo, entrata contraria, obiettivo 38% del corpo, stop oltre l'estremo + 0,5 volte la media, chiusura dopo 6 ore, 0,01 lotti, massimo 2 operazioni, limiti −10% al giorno e −20% a settimana, stop sotto 50.
- **Notizie**: calendario gratuito Forex Factory (eventi ad alto impatto USD/GBP), aggiornato ogni ora. Niente nuovi ordini 30 minuti prima, chiusura 10 minuti prima, nessuna operazione contraria per 3 ore dopo una banca centrale. Il calendario non dà i valori usciti, quindi il filtro «sorpresa rispetto alle attese» dell'EA qui non c'è.
- **Solo demo** finché non abiliti il conto reale dalla pagina di configurazione.
- **Configurazione**: `/setup` (chiave di scrittura). Le chiavi cTrader e il token Telegram restano in KV e non vengono più mostrati; l'accesso al conto passa dalla pagina ufficiale di cTrader (OAuth), la password non passa mai da qui.
- File: `dashboard/motore.js` (strategia e gestione), `dashboard/ctrader.js` (protocollo), `dashboard/setup.html`, `dashboard/worker.js`.

Se il motore cTrader non è collegato, la dashboard continua a mostrare il report inviato dall'EA MT5.

## Impostazioni principali

| Parametro | Predefinito | Significato |
|---|---|---|
| Lotti fissi | 0,01 | il minimo; con 0 l'EA calcola i lotti dal rischio % |
| Rischio massimo per operazione | 6% | se lo stop costerebbe di più, non entra |
| Strumenti | GBPUSD | scelto con le prove nello Strategy Tester |
| Operazioni aperte al massimo | 2 | con 100 € ogni operazione impegna circa 35–40 € di margine |
| Perdita giornaliera / settimanale | 10% / 20% | superata, chiude tutto e si ferma |
| Capitale minimo | 50 € | sotto, chiude tutto e smette di operare |
| Picco: ampiezza | 2–5 volte la media | oltre 5 è una "corsa" e non entra |
| Volumi del picco | 1,5 volte la media | |
| Obiettivo / durata massima | 38% del picco / 6 ore | |
| Solo picchi con notizia | no | sì = solo dopo notizie ad alto impatto |

La leva la decide il broker (ESMA: forex principali 1:30, oro 1:20, indici 1:20, altre materie prime 1:10, azioni 1:5, cripto 1:2); l'EA calcola la dimensione in base al rischio, non alla leva massima.

## Aggiornare la dashboard

Il servizio è il Worker `fintel-mt5` sul tuo account Cloudflare, con il namespace KV `fintel-mt5-report`. Per pubblicare modifiche: `npx wrangler deploy` dalla cartella `dashboard` (con `wrangler.toml`, che contiene anche il controllo ogni 5 minuti), oppure chiedimelo.

> Avvertenza: strumento di automazione senza garanzia di profitto. Il trading con leva comporta un rischio elevato di perdere denaro; i risultati passati o simulati non garantiscono quelli futuri.
