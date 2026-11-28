// Config plugin locale: firma la build release con il keystore personale di GioOS
// se in ~/.gradle/gradle.properties (o android/gradle.properties) ci sono le proprietà
// GIOOS_STORE_FILE, GIOOS_STORE_PASSWORD, GIOOS_KEY_ALIAS, GIOOS_KEY_PASSWORD.
// Senza queste proprietà la release resta firmata con la chiave di debug (solo per prove).
// Serve solo per la build locale: EAS Build usa le proprie credenziali.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARCATORE = '// gioos-firma-release';

const BLOCCO_CONFIG = `
        release {
            ${MARCATORE}
            if (project.hasProperty('GIOOS_STORE_FILE')) {
                storeFile file(GIOOS_STORE_FILE)
                storePassword GIOOS_STORE_PASSWORD
                keyAlias GIOOS_KEY_ALIAS
                keyPassword GIOOS_KEY_PASSWORD
            }
        }`;

module.exports = function withFirmaRelease(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes(MARCATORE)) return cfg;

    // 1) aggiunge la signingConfig "release" dopo quella di debug
    gradle = gradle.replace(/(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/, `$1${BLOCCO_CONFIG}`);
    // 2) la build release usa la chiave personale se configurata
    gradle = gradle.replace(
      /(release\s*\{\s*\n(?:\s*\/\/[^\n]*\n)*\s*)signingConfig signingConfigs\.debug/,
      "$1signingConfig project.hasProperty('GIOOS_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
    );
    if (!gradle.includes(MARCATORE) || !gradle.includes('signingConfigs.release :')) {
      throw new Error('firma-release: struttura di app/build.gradle non riconosciuta');
    }
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
