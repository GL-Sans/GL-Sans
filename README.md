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
| `mt5/FinTelEA.mq5` | Expert Advisor: segnali swing (4 ore + giornaliero) e tecnici (1 ora, 10 controlli), apertura ordini con stop e TP3 già sul server del broker, 40% al TP1 con stop a pareggio, 40% al TP2 con stop sul TP1, limiti di rischio, filtro notizie, report verso la dashboard |
| `dashboard/index.html` | Dashboard in italiano: capitale, timeline delle operazioni (vinte/perse/aperte), costi (commissioni, swap), leva e margine, limiti di perdita, posizioni aperte, scadenziario (notizie, triplo swap, chiusure, scadenze delle operazioni), report mensile, per strumento e per categoria |
| `dashboard/worker.js` | Servizio Cloudflare che riceve il report dall'EA e lo mostra alla dashboard (protetto da due chiavi) |

## 1. Installare l'EA (5 minuti)

1. In MetaTrader 5: **File → Apri cartella dati → MQL5 → Experts**, copia lì `FinTelEA.mq5`.
2. Apri **MetaEditor** (F4), apri il file e premi **Compila** (F7). Deve dire *0 errori*. Se ci sono errori mandami il testo.
3. **Strumenti → Opzioni → Expert Advisor**:
   - spunta *Consenti il trading algoritmico*;
   - spunta *Consenti WebRequest per gli URL elencati* e aggiungi `https://fintel-mt5.plannerconcorsi.workers.dev`.
4. **Strumenti → Opzioni → Notifiche**: spunta *Abilita notifiche push* e inserisci il tuo MetaQuotes ID (lo trovi nell'app MetaTrader 5 del telefono: *Impostazioni → Messaggi*).
5. Apri un grafico qualsiasi (es. EURUSD H1) e trascina sopra **FinTelEA**. Nella scheda *Parametri di input* inserisci indirizzo e chiave di scrittura che trovi in `CHIAVI-PRIVATE.txt`.
6. Controlla i nomi degli strumenti: devono essere identici a quelli del tuo *Market Watch* (es. su alcuni conti Pepperstone l'oro è `XAUUSD`, su altri `XAUUSD.a`). Gli strumenti non trovati appaiono con ⚠ nella dashboard.

**Sul conto reale l'EA non opera** finché non metti *Consenti il trading sul conto REALE = true*. Prima usalo sul demo.

## 2. La dashboard

Apri il link in `CHIAVI-PRIVATE.txt` sul telefono (una volta sola: la chiave resta salvata). Puoi aggiungerla alla schermata Home dal menu del browser. Si aggiorna da sola ogni 2 minuti. *Vedi un esempio* mostra dati finti per capire com'è fatta.

## 3. Percorso consigliato prima dei soldi veri

1. **Strategy Tester** (Ctrl+R): EA FinTelEA, simbolo EURUSD o XAUUSD, *Ogni tick basato su tick reali*, almeno 2 anni. Il numero che conta: profit factor sopra 1,3 e ribasso massimo sotto il 15%. Nel tester il filtro notizie è spento (il calendario non è disponibile nel passato).
2. **Conto demo Pepperstone** per almeno 4–8 settimane, con la dashboard collegata.
3. **Conto reale** solo se i risultati sul demo confermano il test, con rischio 0,25–0,5% per operazione.

## 4. Farlo girare 24 ore su 24

L'EA funziona solo quando MetaTrader 5 è aperto. Opzioni gratuite:
- **VPS gratuito di Pepperstone** (se il tuo conto rispetta i requisiti di volume/deposito: chiedi al supporto);
- **VPS integrato di MetaTrader** (a pagamento, circa 10–15 $/mese) – opzionale;
- il tuo **PC acceso** con MetaTrader 5 aperto (gratis).

Stop e TP3 sono sul server del broker: se il PC si spegne le operazioni restano protette, ma TP1/TP2, scadenze e limiti giornalieri funzionano solo con l'EA acceso.

## Impostazioni principali

| Parametro | Predefinito | Significato |
|---|---|---|
| Rischio per operazione | 0,5% | quanto perdi se viene preso lo stop |
| Margine massimo per operazione | 10% | limite all'uso della leva |
| Massimo per categoria / totale | 2 / 6 | evita di caricarsi su un solo mercato |
| Perdita giornaliera / settimanale | 3% / 6% | superata, chiude tutto e si ferma |
| Spread massimo | 0,15 × ATR | niente ordini con spread anomalo |
| Minuti prima della chiusura | 30 | niente nuovi ordini a mercato che chiude |
| Profilo | prudente | prudente / equilibrato / dinamico |

La leva la decide il broker (ESMA: forex principali 1:30, oro 1:20, indici 1:20, altre materie prime 1:10, azioni 1:5, cripto 1:2); l'EA calcola la dimensione in base al rischio, non alla leva massima.

## Aggiornare la dashboard

Il servizio è il Worker `fintel-mt5` sul tuo account Cloudflare, con il namespace KV `fintel-mt5-report`. Per pubblicare modifiche: `npx wrangler deploy` dalla cartella `dashboard` (con `wrangler.toml`), oppure chiedimelo.

> Avvertenza: strumento di automazione senza garanzia di profitto. Il trading con leva comporta un rischio elevato di perdere denaro; i risultati passati o simulati non garantiscono quelli futuri.
