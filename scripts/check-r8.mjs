/**
 * R8 en release (plugins/withR8.js) tiene que salir de cada prebuild: Play pide 25% de ofuscación, optimización y
 * reducción del código DEX desde febrero de 2027.
 *
 * 1. app.json registra el plugin.
 * 2. Corriendo solo los mods del plugin sobre una plantilla: gradle.properties enciende minify y shrinkResources,
 *    build.gradle usa proguard-android-optimize.txt (el otro apaga la optimización), y se escriben las reglas y keep.xml.
 * 3. Las reglas no apagan R8 ni protegen todo (así no se llega al 25%), y traen la de Credential Manager (Google).
 *    keep.xml conserva fuentes, raw y drawables: React Native y expo-font los buscan por nombre.
 * 4. Si android/ ya trae lo del plugin, es lo mismo que genera hoy. Con --despues-de-prebuild es obligatorio.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const PLUGIN = path.join(ROOT, 'plugins', 'withR8.js');
const DESPUES_DE_PREBUILD = process.argv.includes('--despues-de-prebuild');
const fallas = [];
const falla = (m) => fallas.push(m);

const PLANTILLA_GRADLE = `android {
    buildTypes {
        release {
            shrinkResources enableShrinkResources.toBoolean()
            minifyEnabled enableMinifyInReleaseBuilds
            proguardFiles getDefaultProguardFile("proguard-android.txt"), "proguard-rules.pro"
        }
    }
}
`;

const plugins = require(path.join(ROOT, 'app.json')).expo.plugins.map((p) => (Array.isArray(p) ? p[0] : p));
if (!plugins.includes('./plugins/withR8.js')) falla('app.json no registra "./plugins/withR8.js" en plugins');

if (!fs.existsSync(PLUGIN)) {
  falla('no existe plugins/withR8.js');
} else {
  const withR8 = require(PLUGIN);
  const { REGLAS, KEEP_XML, PROPIEDADES } = withR8;
  const mods = withR8({ name: 'wero', slug: 'wero' }).mods?.android ?? {};
  const pedido = (modName, platformProjectRoot) => ({ projectRoot: ROOT, platformProjectRoot, modName, platform: 'android', introspect: false });

  if (!mods.gradleProperties) falla('el plugin no toca gradle.properties');
  else {
    const res = await mods.gradleProperties({ modResults: [{ type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'false' }], modRequest: pedido('gradleProperties') });
    const valor = (k) => res.modResults.filter((p) => p.key === k).map((p) => p.value);
    for (const k of ['android.enableMinifyInReleaseBuilds', 'android.enableShrinkResourcesInReleaseBuilds']) {
      if (JSON.stringify(valor(k)) !== '["true"]') falla(`gradle.properties: ${k} debe quedar una vez en true (queda ${JSON.stringify(valor(k))})`);
    }
  }

  if (!mods.appBuildGradle) falla('el plugin no toca android/app/build.gradle');
  else {
    const res = await mods.appBuildGradle({ modResults: { contents: PLANTILLA_GRADLE, language: 'groovy' }, modRequest: pedido('appBuildGradle') }).catch((e) => (falla(`build.gradle: ${e.message}`), null));
    const g = res?.modResults.contents ?? '';
    if (!g.includes('getDefaultProguardFile("proguard-android-optimize.txt")')) falla('build.gradle no usa proguard-android-optimize.txt');
    if (g.includes('"proguard-android.txt"')) falla('build.gradle sigue con proguard-android.txt (apaga la optimización)');
    if (res) {
      const otra = await mods.appBuildGradle({ modResults: { contents: g, language: 'groovy' }, modRequest: pedido('appBuildGradle') });
      if (otra.modResults.contents !== g) falla('el mod de build.gradle no es idempotente');
    }
  }

  if (!mods.dangerous) falla('el plugin no escribe las reglas ni keep.xml');
  else {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-r8-'));
    try {
      await mods.dangerous({ modResults: {}, modRequest: pedido('dangerous', tmp) });
      const leer = (rel) => (fs.existsSync(path.join(tmp, rel)) ? fs.readFileSync(path.join(tmp, rel), 'utf8') : null);
      if (leer('app/proguard-rules.pro') !== REGLAS) falla('no escribe app/proguard-rules.pro con las reglas del plugin');
      if (leer('app/src/main/res/raw/keep.xml') !== KEEP_XML) falla('no escribe app/src/main/res/raw/keep.xml');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  if (typeof REGLAS === 'string') {
    for (const prohibida of [/^-dontobfuscate/m, /^-dontoptimize/m, /^-dontshrink/m, /^-keep\S*\s+class\s+\*\*\s*\{/m, /^-keep\S*\s+class\s+(com|androidx|expo|io|app)\.\*\*/m]) {
      if (prohibida.test(REGLAS)) falla(`las reglas apagan R8 o protegen de más: ${prohibida}`);
    }
    if (!/^-if class androidx\.credentials\.CredentialManager$/m.test(REGLAS) || !/^-keep class androidx\.credentials\.playservices\.\*\* \{ \*; \}$/m.test(REGLAS)) falla('falta la regla de Credential Manager (entrar con Google)');
  }
  if (typeof KEEP_XML === 'string' && !/tools:keep="@font\/\*,@raw\/\*,@drawable\/\*"/.test(KEEP_XML)) falla('keep.xml no conserva @font/*, @raw/* y @drawable/*');

  const ANDROID = path.join(ROOT, 'android');
  const archivo = (rel) => (fs.existsSync(path.join(ANDROID, rel)) ? fs.readFileSync(path.join(ANDROID, rel), 'utf8') : null);
  const reglasHoy = archivo('app/proguard-rules.pro');
  if (reglasHoy !== null && (reglasHoy.includes(withR8.MARCA) || DESPUES_DE_PREBUILD)) {
    if (reglasHoy !== REGLAS) falla('android/app/proguard-rules.pro no es el que genera el plugin hoy: corre npx expo prebuild --platform android');
    if (archivo('app/src/main/res/raw/keep.xml') !== KEEP_XML) falla('android/.../raw/keep.xml no es el que genera el plugin hoy');
    const props = archivo('gradle.properties') ?? '';
    for (const [k, v] of Object.entries(PROPIEDADES ?? {})) if (!new RegExp(`^${k.replace(/\./g, '\\.')}=${v}$`, 'm').test(props)) falla(`android/gradle.properties no trae ${k}=${v}`);
    if (!(archivo('app/build.gradle') ?? '').includes('proguard-android-optimize.txt')) falla('android/app/build.gradle no usa proguard-android-optimize.txt');
  } else if (DESPUES_DE_PREBUILD) {
    falla('no existe android/app/proguard-rules.pro: el prebuild no corrió');
  }
}

if (fallas.length) {
  console.error('check-r8: FALLA');
  for (const f of fallas) console.error(`  - ${f}`);
  process.exitCode = 1;
} else {
  console.log(`check-r8: ok (R8 con optimización y reglas mínimas salen del prebuild${DESPUES_DE_PREBUILD ? ' y están en android/' : ''})`);
}
