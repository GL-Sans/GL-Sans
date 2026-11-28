# GioOS

App Android personale (Expo SDK 58 + React Native + TypeScript) che raccoglie calendario, lavoro, studio, salute, finanze, persone, obiettivi, note e documenti.
Tutto resta sul telefono: nessun server, nessuna API esterna, nessun login, nessuna telemetria.

- Package: `com.giorgio.gioos` — Nome: **GioOS**
- Database locale: SQLite (`gioos.db`) con drizzle-orm e migrazioni generate da drizzle-kit
- Calendario: calendari già sincronizzati sul telefono (Calendar Provider di Android), nessuna API Google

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

## Struttura

```
app/                  rotte Expo Router: (tabs)/index, calendario, schede, altro, impostazioni/…
src/db/               schema drizzle, migrazioni, client, impostazioni, cestino, dati demo
src/lib/              date, valuta, uuid, aree
src/components/ui/    componenti di base (Button, Input, Select, BottomSheet, Card, …)
src/modules/          un modulo per area + registry.ts
src/theme/            palette e tema scuro/chiaro/sistema
plugins/              config plugin locali (firma release)
scripts/              impacchettamento delle migrazioni
```
