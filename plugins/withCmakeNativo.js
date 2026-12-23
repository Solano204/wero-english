/**
 * CMake 4.1.2 para todos los módulos nativos.
 *
 * Con el CMake 3.22.1 que trae el SDK por defecto, Reanimated en armeabi-v7a truena con
 * "manifest 'build.ninja' still dirty after 100 tries": su ninja 1.10 no puede leer una ruta de prefab de
 * más de 260 caracteres (la ruta de este worktree es larga). CMake 4 ya no acepta proyectos con
 * `cmake_minimum_required` menor a 3.5, de ahí CMAKE_POLICY_VERSION_MINIMUM.
 *
 * Antes esto vivía en `android/local.properties` (cmake.dir) y en una variable de entorno de la terminal:
 * los dos fuera de Git, y un `prebuild --clean` borraba el primero. Este plugin lo escribe en
 * `android/build.gradle` cada vez que se genera. Requiere "cmake;4.1.2" instalado en el SDK.
 * Lo verifica scripts/check-cmake.mjs.
 */
const { withProjectBuildGradle } = require('expo/config-plugins');

const CMAKE_VERSION = '4.1.2';
const POLITICA_MINIMA = '3.5';
const MARCA = '// wero: CMake nativo (plugins/withCmakeNativo.js)';

// Antes de `com.facebook.react.rootproject`: ese plugin evalúa :app en el acto, y para entonces
// el withId tiene que estar registrado o :app se queda con el CMake por defecto.
const BLOQUE = `${MARCA}
subprojects { sub ->
  ['com.android.application', 'com.android.library'].each { id ->
    sub.plugins.withId(id) {
      sub.android.externalNativeBuild.cmake.version = '${CMAKE_VERSION}'
      sub.android.defaultConfig.externalNativeBuild.cmake.arguments('-DCMAKE_POLICY_VERSION_MINIMUM=${POLITICA_MINIMA}')
    }
  }
}

`;

function agregarCmake(gradle) {
  if (gradle.includes(MARCA)) return gradle;
  const ancla = /^apply plugin: ["']expo-root-project["']/m;
  if (!ancla.test(gradle)) {
    throw new Error('withCmakeNativo: no se encontró `apply plugin: "expo-root-project"` en android/build.gradle');
  }
  return gradle.replace(ancla, (m) => `${BLOQUE}${m}`);
}

module.exports = function withCmakeNativo(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withCmakeNativo: android/build.gradle no es Groovy');
    }
    cfg.modResults.contents = agregarCmake(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.agregarCmake = agregarCmake;
module.exports.MARCA = MARCA;
module.exports.CMAKE_VERSION = CMAKE_VERSION;
