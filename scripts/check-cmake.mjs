/**
 * El ajuste de CMake 4.1.2 (plugins/withCmakeNativo.js) tiene que salir de cada prebuild.
 *
 * 1. Arma la config igual que `expo prebuild` (getPrebuildConfigAsync, con los plugins de app.json) y corre su mod de android/build.gradle sobre la
 *    plantilla: el resultado debe traer el bloque una sola vez, antes de `com.facebook.react.rootproject`,
 *    con la versión y la política mínima. Así truena si alguien saca el plugin de app.json o lo rompe.
 * 2. El SDK tiene instalado cmake/4.1.2 (sin él, Gradle no encuentra la versión pedida).
 * 3. Si android/build.gradle ya trae el bloque, es el mismo que genera el plugin hoy.
 *    Con --despues-de-prebuild, además es obligatorio que lo traiga.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const { getPrebuildConfigAsync } = createRequire(require.resolve('expo/package.json'))('@expo/prebuild-config');
const { MARCA, CMAKE_VERSION, agregarCmake } = require(path.join(ROOT, 'plugins', 'withCmakeNativo.js'));

const DESPUES_DE_PREBUILD = process.argv.includes('--despues-de-prebuild');
const GRADLE = path.join(ROOT, 'android', 'build.gradle');
const PLANTILLA = `buildscript {
  dependencies {
    classpath('com.android.tools.build:gradle')
  }
}

apply plugin: "expo-root-project"
apply plugin: "com.facebook.react.rootproject"
`;

const fallas = [];
const falla = (m) => fallas.push(m);

/** El bloque del plugin dentro de un build.gradle (de la marca al apply de expo-root-project). */
function bloqueDe(texto) {
  const i = texto.indexOf(MARCA);
  return i < 0 ? null : texto.slice(i, texto.search(/^apply plugin: ["']expo-root-project["']/m));
}

/** android/build.gradle sin el bloque del plugin: lo que entrega la plantilla de Expo. */
function plantilla() {
  if (!fs.existsSync(GRADLE)) return PLANTILLA;
  const actual = fs.readFileSync(GRADLE, 'utf8');
  const i = actual.indexOf(MARCA);
  if (i < 0) return actual;
  const fin = actual.search(/^apply plugin: ["']expo-root-project["']/m);
  return actual.slice(0, i) + actual.slice(fin);
}

async function salidaDelPrebuild(base) {
  const { exp } = await getPrebuildConfigAsync(ROOT, { platforms: ['android'] });
  const mod = exp.mods?.android?.projectBuildGradle;
  if (!mod) return null;
  const res = await mod({
    ...exp,
    modResults: { path: GRADLE, contents: base, language: 'groovy' },
    modRequest: { projectRoot: ROOT, platformProjectRoot: path.join(ROOT, 'android'), modName: 'projectBuildGradle', platform: 'android', introspect: false },
  });
  return res.modResults.contents;
}

function revisarBloque(texto, donde) {
  const veces = texto.split(MARCA).length - 1;
  if (veces !== 1) return falla(`${donde}: el bloque de CMake aparece ${veces} veces (debe ser 1)`);
  const bloque = texto.slice(texto.indexOf(MARCA));
  if (!bloque.includes(`cmake.version = '${CMAKE_VERSION}'`)) falla(`${donde}: no fija cmake.version = '${CMAKE_VERSION}'`);
  if (!bloque.includes('-DCMAKE_POLICY_VERSION_MINIMUM=3.5')) falla(`${donde}: no pasa -DCMAKE_POLICY_VERSION_MINIMUM=3.5`);
  if (!/com\.android\.application/.test(bloque) || !/com\.android\.library/.test(bloque)) falla(`${donde}: no cubre app y librerías`);
  const raiz = texto.search(/^apply plugin: ["']com\.facebook\.react\.rootproject["']/m);
  if (raiz >= 0 && texto.indexOf(MARCA) > raiz) falla(`${donde}: el bloque va después de com.facebook.react.rootproject (:app ya se evaluó)`);
}

function sdkDir() {
  const props = path.join(ROOT, 'android', 'local.properties');
  const deProps = fs.existsSync(props) && /^sdk\.dir=(.*)$/m.exec(fs.readFileSync(props, 'utf8'))?.[1].replace(/\\(.)/g, '$1');
  return [deProps, process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk')]
    .find((d) => d && fs.existsSync(d));
}

const base = plantilla();
const salida = await salidaDelPrebuild(base);
if (salida === null) {
  falla('app.json no registra ningún mod de android/build.gradle: falta "./plugins/withCmakeNativo.js" en plugins');
} else {
  revisarBloque(salida, 'prebuild simulado');
  if (salida.includes(MARCA) && agregarCmake(salida) !== salida) falla('el plugin no es idempotente: un segundo prebuild duplicaría el bloque');
}

const sdk = sdkDir();
if (!sdk) console.warn(`check-cmake: no encontré el SDK de Android; no reviso que cmake/${CMAKE_VERSION} esté instalado`);
else if (!fs.existsSync(path.join(sdk, 'cmake', CMAKE_VERSION))) falla(`el SDK (${sdk}) no tiene cmake/${CMAKE_VERSION}: instálalo con sdkmanager "cmake;${CMAKE_VERSION}"`);

if (fs.existsSync(GRADLE)) {
  const actual = fs.readFileSync(GRADLE, 'utf8');
  if (actual.includes(MARCA)) {
    revisarBloque(actual, 'android/build.gradle');
    if (salida !== null && bloqueDe(actual) !== bloqueDe(salida)) falla('android/build.gradle trae un bloque de CMake distinto al que genera el plugin hoy: corre npx expo prebuild --platform android');
  } else if (DESPUES_DE_PREBUILD) {
    falla('android/build.gradle no trae el bloque de CMake después del prebuild');
  }
} else if (DESPUES_DE_PREBUILD) {
  falla('no existe android/build.gradle: el prebuild no corrió');
}

if (fallas.length) {
  console.error('check-cmake: FALLA');
  for (const f of fallas) console.error(`  - ${f}`);
  process.exitCode = 1;
} else {
  console.log(`check-cmake: ok (CMake ${CMAKE_VERSION} sale del prebuild${DESPUES_DE_PREBUILD ? ' y está en android/' : ''})`);
}
