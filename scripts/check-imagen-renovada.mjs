/**
 * Una imagen que cambia en R2 llega a quien ya bajó todo, y solo esa: npm run check:imagen-renovada
 *
 * Se anota en IMAGENES_RENOVADAS (src/config/medios.ts) y se sube a img/vN/. Con los servicios reales de medios (de
 * mentira solo la red, el disco y la base): la renovada se baja, la vieja se borra, y ni las demás ni un zip se piden.
 */
import assert from 'node:assert/strict';
import { crearMundo } from './lib/montar.mjs';

const RUTAS = Array.from({ length: 300 }, (_, i) => `img/${i + 151}.webp`);
const CAMBIADAS = RUTAS.slice(0, 80);
const respiro = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function telefono(enTelefono) {
  const g = { disco: new Set(enTelefono), tabla: new Set(enTelefono), pedidas: [], zips: 0 };
  class File {
    constructor(...partes) { this.uri = partes.map((p) => p.uri ?? p).join('/').replace(/^doc\/media\//, ''); }
    get exists() { return g.disco.has(this.uri); }
    get size() { return 1; }
    delete() { g.disco.delete(this.uri); }
    async move(destino) { g.disco.delete(this.uri); g.disco.add(destino.uri); }
  }
  class Directory { constructor(...partes) { this.uri = partes.map((p) => p.uri ?? p).join('/'); } get exists() { return true; } }
  const mundo = crearMundo({
    '@react-native-async-storage/async-storage': { default: { getItem: async () => null, setItem: async () => {} }, __esModule: true },
    'expo-asset': { Asset: {} },
    'expo-file-system': { Directory, File, Paths: { document: 'doc' } },
    'src/assets/bundled.ts': { PACKS_INCLUIDOS: [], bundledModule: () => null, isBundled: () => false, BUNDLED_COUNT: 0 },
    'src/data/contenido.ts': { loadContent: () => ({ gramatica: RUTAS }) },
    'src/data/escenarios.ts': { getEscenarios: () => [] },
    'src/data/repos/frases.ts': { getMediosPorPack: async () => new Map() },
    'src/data/repos/medios.ts': { rutasDescargadas: async () => [...g.tabla], registrarMedio: async (r) => g.tabla.add(r), registrarMedios: async () => {} },
    'src/services/cuenta/consentimiento.ts': { vigente: async () => true, alGuardar() {} },
    'src/services/fallas.ts': { registrarFalla: async (e) => { throw e; } },
    'src/services/conexion.ts': { esWifi: () => true, escucharRed: async () => {}, sinConexion: () => false, suscribirRed() {} },
    'src/services/faltaAudio.ts': { avisarFalta() {} },
    'src/services/bajarMedio.ts': { concurrenciaPermitida: () => 3, bajarConReintentos: async (url, parte) => { g.pedidas.push(new URL(url).pathname.slice(1)); g.disco.add(parte.uri); return 'ok'; } },
    'src/services/paquetesZip.ts': {
      pedirPaquetes: async () => [{ ruta: 'paquetes/imagenes.zip', bytes: 52_000_000, md5: 'x', archivos: RUTAS.map((r) => config.rutaRemota(r)) }],
      bajarPaquete: async () => ((g.zips += 1), 'red'),
      sacarPaquete: async () => true,
    },
  });
  const config = mundo.cargar('src/config/medios.ts');
  return { g, config, media: mundo.cargar('src/services/media.ts'), paquete: mundo.cargar('src/services/paqueteCompleto.ts') };
}

let pruebas = 0;
async function prueba(nombre, fn) {
  await fn();
  pruebas += 1;
  console.log(`  ok  ${nombre}`);
}

await prueba('con todo bajado y nada renovado no falta nada', async () => {
  const { g, paquete } = telefono(RUTAS);
  await paquete.revisarPaquete();
  assert.equal(paquete.estadoPaquete().fase, 'completo');
  assert.deepEqual(g.pedidas, []);
});

await prueba('las renovadas se bajan sueltas, solo ellas, y su copia vieja se borra', async () => {
  const { g, config, paquete } = telefono(RUTAS);
  for (const r of CAMBIADAS) config.IMAGENES_RENOVADAS[r] = 'v2';
  await paquete.revisarPaquete();
  assert.equal(paquete.estadoPaquete().total - paquete.estadoPaquete().hechos, CAMBIADAS.length, 'Descargas cuenta las que faltan');
  await paquete.descargarTodo();
  await respiro();
  assert.equal(g.zips, 0, 'un zip de 50 MB por unas cuantas imágenes, no');
  assert.deepEqual([...g.pedidas].sort(), CAMBIADAS.map((r) => r.replace('img/', 'img/v2/')).sort());
  assert.equal(paquete.estadoPaquete().fase, 'completo');
  assert.ok(CAMBIADAS.every((r) => !g.disco.has(r)), 'la vieja ya no ocupa lugar');
  assert.equal(g.disco.size, RUTAS.length);
});

await prueba('al verla en pantalla también se baja la nueva', async () => {
  const { g, config, media } = telefono(RUTAS);
  config.IMAGENES_RENOVADAS['img/200.webp'] = 'v2';
  assert.equal(media.hayArchivo('img/200.webp'), false);
  await respiro(5);
  assert.equal(media.hayArchivo('img/200.webp'), true);
  assert.equal(media.imageSource('img/200.webp').uri, 'img/v2/200.webp');
  assert.deepEqual(g.pedidas, ['img/v2/200.webp']);
});

await prueba('quien instala por primera vez sí usa los zips', async () => {
  const { g, paquete } = telefono([]);
  await paquete.descargarTodo();
  assert.equal(g.zips, 1);
});

await prueba('lo anotado es una imagen de la app con su versión', () => {
  const { config } = telefono([]);
  for (const [ruta, version] of Object.entries(config.IMAGENES_RENOVADAS)) assert.ok(/^img\/[^.]+\.webp$/.test(ruta) && /^v[2-9]\d*$/.test(version), ruta);
});

console.log(`check-imagen-renovada: ${pruebas} pruebas en verde`);
