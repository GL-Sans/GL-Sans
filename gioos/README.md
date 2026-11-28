# GioOS

App Android personale (Expo SDK 58 + React Native + TypeScript) che raccoglie calendario, lavoro, studio, salute, finanze, persone, obiettivi, note e documenti.
Tutto resta sul telefono: nessun server, nessuna API esterna, nessun login, nessuna telemetria. Funziona completamente offline.

- Package: `com.giorgio.gioos` — Nome: **GioOS** — Versione: vedi `app.json` (`version` e `android.versionCode`)
- Database locale: SQLite (`gioos.db`) con drizzle-orm e migrazioni generate da drizzle-kit
- Calendario: calendari già sincronizzati sul telefono (Calendar Provider di Android), nessuna API Google
- Notifiche: solo locali (expo-notifications), riprogrammate a ogni apertura e dopo un import

## Cosa fa

| Area       | Funzioni                                                                                                                                                                                                                                                                                            |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home       | Widget riordinabili/nascondibili: Oggi e domani, Attività, Abitudini, Allenamento, Persone da sentire, Prossime scadenze, Soldi del mese, Obiettivi, Backup                                                                                                                                         |
| Calendario | Tutti i calendari del telefono (Google, Samsung, locali) insieme; viste mese/settimana/giorno/agenda; filtro per account; colori personalizzati; unione dei duplicati («in 2 calendari»); creazione/modifica/eliminazione (anche «solo questo / tutta la serie»); scadenze dell'app in sola lettura |
| Attività   | Lista con filtri, vista Oggi, Kanban, checklist, notifica alla scadenza, collegamento agli obiettivi                                                                                                                                                                                                |
| Note       | Markdown con anteprima e checklist spuntabili, tag, note fissate, ricerca, salvataggio automatico                                                                                                                                                                                                   |
| Documenti  | Cartelle annidate, import dal telefono, anteprima immagini, apertura con l'app di sistema, condivisione, rinomina, sposta, spazio occupato                                                                                                                                                          |
| Folletto   | Clienti (chiama/WhatsApp), appuntamenti con esito e sincronizzazione col calendario, statistiche settimanali/mensili, provvigioni nette                                                                                                                                                             |
| HireWave   | To-do, scadenze, contatti, KPI con grafico                                                                                                                                                                                                                                                          |
| Studio     | Concorsi con fasi (anche nel calendario), timer che continua in background, quiz con grafico per materia, ore per settimana e materia                                                                                                                                                               |
| Salute     | Allenamenti con template, test fisici con record e obiettivo, pasti, sonno e peso con grafici 30/90 giorni                                                                                                                                                                                          |
| Finanze    | Movimenti, categorie e conti personalizzabili, budget mensili, risparmi, grafico, esportazione CSV                                                                                                                                                                                                  |
| Persone    | Ordinate per «da sentire», Sentito oggi/Chiama/WhatsApp, storico, compleanni                                                                                                                                                                                                                        |
| Abitudini  | Spunta giornaliera, streak, heatmap, promemoria                                                                                                                                                                                                                                                     |
| Obiettivi  | Perché, milestone, scadenza, task collegati                                                                                                                                                                                                                                                         |
| Globali    | Pulsante «+», ricerca su tutto (e sugli eventi ±90 giorni), riepilogo mattutino, notifica serale persone, cestino con ripristino, backup (anche cifrato e automatico), blocco con impronta/PIN, tema scuro/chiaro/sistema                                                                           |

## Requisiti (Windows)

| Strumento    | Versione                                                        | Note                                                                     |
| ------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Node.js      | 22 LTS o superiore                                              | Serve `node:sqlite` per i test                                           |
| Git          | qualsiasi                                                       | Git Bash o PowerShell                                                    |
| JDK          | 17 (o 21)                                                       | Solo per la build locale                                                 |
| Android SDK  | Platform 36, Build-Tools 36/37, NDK 27.1.12297006, CMake 3.22.1 | Solo per la build locale (si installano da Android Studio → SDK Manager) |
| Account Expo | gratuito                                                        | Solo per EAS Build                                                       |

Tutti i comandi qui sotto funzionano sia in PowerShell sia in Git Bash, salvo dove indicato.

## Primo avvio del progetto

```bash
cd gioos
npm install
npm run typecheck
npm run lint
npm test
```

Script disponibili:

| Comando               | Cosa fa                                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `npm start`           | Avvia Metro per la development build (dev client)                                                                       |
| `npm run android`     | Compila e installa la dev build su un telefono collegato via USB                                                        |
| `npm run typecheck`   | Controllo TypeScript (strict)                                                                                           |
| `npm run lint`        | ESLint                                                                                                                  |
| `npm test`            | Test Jest                                                                                                               |
| `npm run db:generate` | Dopo aver cambiato `src/db/schema.ts`: genera la nuova migrazione e la impacchetta in `src/db/migrations/migrations.ts` |

## Development build (per sviluppare)

GioOS usa `expo-dev-client`, **non Expo Go**.

```bash
npm install -g eas-cli
eas login
eas build -p android --profile development
```

Installa l'APK ottenuto sul telefono (vedi sotto), poi sul PC:

```bash
npm start
```

e apri GioOS sul telefono: si collega a Metro (stessa rete Wi-Fi, oppure via USB con `adb reverse tcp:8081 tcp:8081`).
Nella dev build in Impostazioni compare la sezione **Sviluppo** con "Carica dati demo" e "Azzera database".

## (a) APK con EAS Build (consigliato)

```bash
npm install -g eas-cli
eas login
cd gioos
eas build -p android --profile preview
```

- La prima volta EAS chiede di creare il progetto e di generare un keystore: rispondi **sì**. Il keystore resta salvato sul tuo account Expo e verrà riusato per tutte le build successive (stessa firma ⇒ aggiornamenti senza perdere i dati).
- Alla fine EAS mostra un link e un QR code: aprilo dal telefono per scaricare l'APK.
- Il profilo `preview` produce un APK di release installabile a mano (`android.buildType: "apk"`).

## (b) Build locale su Windows

### 1. Installa JDK 17 e Android SDK

1. Installa **Android Studio**. Da _More Actions → SDK Manager_ installa:
   - _SDK Platforms_: Android 16 (API 36)
   - _SDK Tools_: Android SDK Build-Tools, NDK (Side by side) **27.1.12297006**, CMake **3.22.1**, Android SDK Platform-Tools
2. Installa un **JDK 17** (es. Eclipse Temurin 17) oppure usa quello incluso in Android Studio.
3. Imposta le variabili d'ambiente (PowerShell, una volta sola, poi riapri il terminale):

```powershell
setx ANDROID_HOME "$env:LOCALAPPDATA\Android\Sdk"
setx JAVA_HOME "C:\Program Files\Eclipse Adoptium\jdk-17.0.13.11-hotspot"
```

(adatta il percorso di `JAVA_HOME` alla cartella reale del JDK; con Android Studio puoi usare `C:\Program Files\Android\Android Studio\jbr`).

### 2. Crea il keystore (una volta sola, poi conservalo!)

```powershell
keytool -genkeypair -v -storetype PKCS12 -keystore "$env:USERPROFILE\gioos-release.jks" -alias gioos -keyalg RSA -keysize 2048 -validity 10000
```

Poi crea (o modifica) il file `%USERPROFILE%\.gradle\gradle.properties` con:

```properties
GIOOS_STORE_FILE=C:/Users/TUO_UTENTE/gioos-release.jks
GIOOS_STORE_PASSWORD=la-password-scelta
GIOOS_KEY_ALIAS=gioos
GIOOS_KEY_PASSWORD=la-password-scelta
```

Il plugin `plugins/firma-release.js` usa automaticamente queste proprietà per firmare la release. Senza di esse l'APK viene firmato con la chiave di debug (va bene solo per prove).
**Fai una copia del file `.jks` e delle password**: se li perdi non potrai più aggiornare l'app senza disinstallarla (e perdere i dati).

### 3. Compila l'APK

PowerShell:

```powershell
cd gioos
npm install
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat assembleRelease
```

Git Bash:

```bash
cd gioos
npm install
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease
```

L'APK si trova in `gioos/android/app/build/outputs/apk/release/app-release.apk`.
Per una build più veloce solo per telefoni a 64 bit aggiungi `-PreactNativeArchitectures=arm64-v8a`.

> Nota: se usi sia EAS sia la build locale, le firme sono diverse. Scegli **una** delle due strade e usa sempre quella, altrimenti per aggiornare dovrai disinstallare l'app.

## Installare l'APK sul Samsung

1. Copia l'APK sul telefono (link EAS aperto dal telefono, cavo USB, Google Drive, ecc.).
2. Apri **Archivio** (My Files) → Download e tocca il file `.apk`.
3. La prima volta Android avvisa che l'app di origine non può installare app: tocca **Impostazioni** e attiva **Consenti da questa fonte** (per _Archivio_ o per il browser/Drive che hai usato).
   In alternativa: _Impostazioni → Applicazioni → ⋮ → Accesso speciale → Installa app sconosciute_ → scegli l'app → attiva.
4. Torna indietro e tocca **Installa**. Se compare Play Protect, tocca **Altri dettagli → Installa comunque**.
5. Apri GioOS.

Con il cavo USB (debug USB attivo in _Opzioni sviluppatore_) puoi anche usare:

```bash
adb install -r app-release.apk
```

## Aggiornare senza perdere i dati

- L'aggiornamento conserva il database **solo se** il nuovo APK ha lo **stesso package** (`com.giorgio.gioos`, già fissato in `app.json`) e la **stessa firma** (stesso keystore EAS oppure stesso `.jks` locale).
- Aumenta `version` (es. `0.2.0`) e `android.versionCode` (es. `2`) in `app.json` a ogni nuova versione.
- Installa il nuovo APK sopra quello vecchio, **senza disinstallare**: Android mostra "Aggiornare l'app?" → **Aggiorna**.
- Se Android dice "App non installata" o "conflitto con un pacchetto esistente" la firma è diversa: non disinstallare finché non hai fatto un backup (arriva nella fase 9).
- Il backup automatico di Android è disattivato (`allowBackup: false`): i dati stanno solo nel telefono e nei backup di GioOS.
- Prima di un cambio di firma o di telefono: Impostazioni → Backup e ripristino → Esporta, poi sul nuovo APK → Ripristina.

## Backup

- **Esporta**: un file `gioos-backup-AAAA-MM-GG-HHmm.json` con tutte le tabelle (anche il cestino) e i documenti in base64; con password diventa `.gioos` (AES-256-GCM, chiave PBKDF2-SHA256 a 250.000 iterazioni, salt e nonce casuali). La cifratura richiede qualche secondo.
- **Automatico**: scegli una volta una cartella (es. Download/GioOS); a ogni apertura, se sono passati 7 giorni, GioOS ci salva un backup e tiene gli ultimi 5. Facoltativamente cifrato (password salvata nel Keystore del telefono).
- **Ripristina**: validazione, anteprima dei conteggi, backup di sicurezza automatico dello stato attuale (in `backup-sicurezza/`, ultimi 3), poi sostituzione completa. I backup di versioni precedenti vengono migrati.
- Gli eventi del calendario non sono nel backup: sono già su Google e Samsung.
- Le impostazioni legate al telefono (cartella di backup, blocco) non vengono sovrascritte da un import.

## Sicurezza

Blocco facoltativo (Impostazioni → Sicurezza) con impronta o volto e PIN di riserva (4–8 cifre, hash PBKDF2 salvato con expo-secure-store), richiesto di nuovo dopo 0/1/5/15/30 minuti in background. Dopo 5 PIN errati bisogna attendere 30 secondi.

## Struttura

```
app/                  rotte Expo Router: (tabs)/index, calendario, schede, altro, impostazioni/…
src/db/               schema drizzle, migrazioni, client, impostazioni, cestino, backup, dati demo
src/lib/              date, valuta, uuid, calendario-device, notifiche, backup, crypto, base64, folletto, …
src/components/ui/    componenti di base (Button, Input, Select, BottomSheet, Card, …)
src/modules/          un modulo per area + registry.ts
src/theme/            palette e tema scuro/chiaro/sistema
plugins/              config plugin locali (firma release)
scripts/              impacchettamento delle migrazioni
src/test/             database SQLite reale (node:sqlite) usato dai test
```

## Librerie aggiunte allo stack

Oltre a quelle richieste: `expo-crypto` (numeri casuali sicuri per uuid, salt e nonce), `expo-asset` (richiesta da expo-sqlite), `expo-linear-gradient` (richiesta dai grafici). Solo per sviluppo: `babel-preset-expo`, `@react-native/jest-preset`, `test-renderer`, `@types/node`.
