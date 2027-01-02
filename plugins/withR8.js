/**
 * R8 en release: ofusca, optimiza y reduce el código (Play pide 25% de cada uno desde febrero de 2027).
 *
 * `android/` no va en Git, así que esto no puede vivir en `android/app/build.gradle`: se perdería en el siguiente
 * `prebuild --clean`. Este plugin lo escribe cada vez que se genera:
 *
 * - gradle.properties: minify y shrinkResources encendidos (la plantilla de Expo ya los lee).
 * - build.gradle: `proguard-android-optimize.txt`; el `proguard-android.txt` de la plantilla apaga la optimización.
 * - proguard-rules.pro: solo lo que las librerías no traen. React Native, Reanimated, worklets, Expo, AdMob, Skia y
 *   demás traen sus propias reglas; proteger paquetes enteros haría que no se llegue al 25%.
 * - res/raw/keep.xml: React Native busca por nombre las imágenes y audios del bundle, y expo-font las fuentes; el
 *   reductor de recursos no lo ve y los quitaría.
 *
 * Lo verifica scripts/check-r8.mjs.
 */
const fs = require('node:fs');
const path = require('node:path');
const { withAppBuildGradle, withDangerousMod, withGradleProperties } = require('expo/config-plugins');

const MARCA = '# wero: reglas de R8 (plugins/withR8.js)';

const PROPIEDADES = {
  'android.enableMinifyInReleaseBuilds': 'true',
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
};

const REGLAS = `${MARCA}
# Cada librería trae sus reglas; aquí solo va lo que les falta.

# Entrar con Google (modules/wero-google-auth): Credential Manager carga su proveedor de Play Services por nombre.
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }
`;

const KEEP_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- wero: recursos que se buscan por nombre (plugins/withR8.js) -->
<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@font/*,@raw/*,@drawable/*" />
`;

function ponerPropiedades(props) {
  const resto = props.filter((p) => !(p.type === 'property' && p.key in PROPIEDADES));
  return [...resto, ...Object.entries(PROPIEDADES).map(([key, value]) => ({ type: 'property', key, value }))];
}

const optimizar = (gradle) => gradle.replace(/getDefaultProguardFile\(["']proguard-android\.txt["']\)/g, 'getDefaultProguardFile("proguard-android-optimize.txt")');

function escribir(raizAndroid) {
  const reglas = path.join(raizAndroid, 'app', 'proguard-rules.pro');
  const keep = path.join(raizAndroid, 'app', 'src', 'main', 'res', 'raw', 'keep.xml');
  fs.mkdirSync(path.dirname(reglas), { recursive: true });
  fs.mkdirSync(path.dirname(keep), { recursive: true });
  fs.writeFileSync(reglas, REGLAS);
  fs.writeFileSync(keep, KEEP_XML);
}

module.exports = function withR8(config) {
  config = withGradleProperties(config, (cfg) => {
    cfg.modResults = ponerPropiedades(cfg.modResults);
    return cfg;
  });
  config = withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') throw new Error('withR8: android/app/build.gradle no es Groovy');
    cfg.modResults.contents = optimizar(cfg.modResults.contents);
    if (!cfg.modResults.contents.includes('proguard-android-optimize.txt')) {
      throw new Error('withR8: no se encontró getDefaultProguardFile(...) en android/app/build.gradle');
    }
    return cfg;
  });
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      escribir(cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);
};

module.exports.MARCA = MARCA;
module.exports.PROPIEDADES = PROPIEDADES;
module.exports.REGLAS = REGLAS;
module.exports.KEEP_XML = KEEP_XML;
