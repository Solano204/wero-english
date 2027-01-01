/**
 * Los arreglos que le faltan a una librería nativa: node scripts/parches-nativos.mjs (corre solo después de npm install).
 * Con --comprobar no escribe: falla si alguno no está puesto (npm run check:parches-nativos).
 *
 * Reanimated 4.5.1, el congelamiento de Colmena (31 dic 2026). Cada figura de react-native-svg avisa de su tamaño
 * mientras se dibuja, y con cada aviso Reanimated volvía a aplicar TODAS las vistas animadas de la app, no solo las
 * pendientes: con 52 hexágonos y todo lo abierto en 20 minutos de uso, más de 5 s con el hilo principal tomado.
 *  1. Un aviso que nadie escucha, a media pintada, ya no aplica nada: lo pendiente sale en el cuadro siguiente.
 *  2. Los avisos que sí se escuchan aplican solo lo pendiente. Es el arreglo oficial de Reanimated 4.9.
 * Se quita al subir a una versión que pida React Native 0.87 o más y ya lo traiga.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const REANIMATED = 'node_modules/react-native-reanimated';
const VERSION = '4.5.1';

const PARCHES = [
  {
    archivo: `${REANIMATED}/android/src/main/java/com/swmansion/reanimated/NodesManager.kt`,
    antes: `                mDrawPassDetector.initialize()
                handleEvent(event)
                performOperationsRespectingDrawPass()
`,
    despues: `                mDrawPassDetector.initialize()
                // wero: an event nobody listens to, in the middle of a draw, has nothing to apply now.
                if (isInDrawPass()) {
                    val name = mCustomEventNamesResolver.resolveCustomEventName(event.eventName)
                    if (name == null || !mNativeProxy!!.isAnyHandlerWaitingForEvent(name, event.viewTag)) {
                        startUpdatingOnAnimationFrame()
                        return
                    }
                }
                handleEvent(event)
                performOperationsRespectingDrawPass()
`,
  },
  {
    archivo: `${REANIMATED}/Common/cpp/reanimated/Fabric/updates/UpdatesRegistry.cpp`,
    antes: `  UpdatesBatch updatesBatch;
  for (const auto &[tag, pair] : updatesRegistry_) {
    const auto &[shadowNodeFamily, props] = pair;
    updatesBatch.emplace_back(shadowNodeFamily, props);
  }
  return updatesBatch;
`,
    despues: `  // wero: backport from 4.9. Only the views updated since the last flush, each once with its merged registry props.
  UpdatesBatch updatesBatch;
  std::unordered_set<Tag> collectedTags;
  for (const auto &[shadowNodeFamily, _] : updatesBatch_) {
    const auto tag = shadowNodeFamily->getTag();
    if (!collectedTags.insert(tag).second) {
      continue;
    }
    const auto it = updatesRegistry_.find(tag);
    if (it != updatesRegistry_.end()) {
      updatesBatch.emplace_back(it->second.first, it->second.second);
    }
  }
  return updatesBatch;
`,
  },
];

const comprobar = process.argv.includes('--comprobar');
const instalada = JSON.parse(fs.readFileSync(path.join(ROOT, REANIMATED, 'package.json'), 'utf8')).version;
if (instalada !== VERSION) {
  console.error(`parches-nativos: son para Reanimated ${VERSION} y está la ${instalada}. Revisa si todavía hacen falta.`);
  process.exit(1);
}
for (const { archivo, antes, despues } of PARCHES) {
  const ruta = path.join(ROOT, archivo);
  const texto = fs.readFileSync(ruta, 'utf8').replaceAll('\r\n', '\n');
  if (texto.includes(despues)) continue;
  if (comprobar || texto.split(antes).length !== 2) {
    console.error(`parches-nativos: falta el arreglo en ${archivo}. ${comprobar ? 'Corre: node scripts/parches-nativos.mjs' : 'El archivo cambió y no se puede poner.'}`);
    process.exit(1);
  }
  fs.writeFileSync(ruta, texto.replace(antes, () => despues));
}
console.log(`parches-nativos: ${PARCHES.length} arreglos puestos en Reanimated ${VERSION}`);
