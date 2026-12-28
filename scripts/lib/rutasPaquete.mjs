/** Lo que «Descargar todo» baja, con el código real de la app: rutas del bucket, sin lo que viene en el APK. */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT, cacheDe, importarTs, leer } from './importarTs.mjs';

/** `rutas`: las del bucket, en el orden en que bajan. `partes`: a qué parte de PESOS toca cada una. `packs`: las de cada pack de frases. */
export async function rutasPaquete() {
  const datos = (n) => JSON.parse(leer(`assets/data/${n}.json`));
  const db = new DatabaseSync(path.join(ROOT, 'assets/data/catalogo.db'), { readOnly: true });
  const empaquetados = fs.readdirSync(path.join(ROOT, 'src/assets/medios')).flatMap((f) => [...leer(`src/assets/medios/${f}`).matchAll(/^ {2}'([^']+)': \d+,$/gm)].map((m) => m[1]));
  globalThis.__rp = {
    db,
    empaquetados: new Set(empaquetados),
    contenido: { gramatica: datos('gramatica'), phrasal: datos('phrasal_verbs'), contracciones: datos('contracciones'), cazalaEntradas: datos('cazala_entradas'), errores: datos('errores'), fonemas: datos('fonemas'), situaciones: datos('situaciones') },
  };
  const cache = cacheDe({
    '@react-native-async-storage/async-storage': 'export default {};',
    'src/data/contenido.ts': 'export const loadContent = () => globalThis.__rp.contenido;',
    'src/data/escenarios.ts': 'export const getEscenarios = () => globalThis.__rp.escenarios;',
    'src/data/cliente.ts': 'export const getDb = async () => ({ getAllAsync: async (q, p = []) => globalThis.__rp.db.prepare(q).all(...p) });',
    'src/services/fallas.ts': 'export const registrarFalla = async (e) => { throw e; };',
    'src/services/cuenta/consentimiento.ts': 'export const vigente = async () => true;',
    'src/services/media.ts': 'export const suscribir = () => {}; export const isBundled = (r) => globalThis.__rp.empaquetados.has(r);',
    'src/services/paquetesZip.ts': 'export const pedirPaquetes = async () => []; export const bajarPaquete = 0; export const sacarPaquete = 0;',
  });
  const { conRutasDeAudio } = await importarTs('src/data/escenariosRutas.ts', cache);
  globalThis.__rp.escenarios = fs.readdirSync(path.join(ROOT, 'assets/data/escenarios')).filter((n) => n.endsWith('.json')).sort().map((n) => conRutasDeAudio(datos(`escenarios/${n.slice(0, -5)}`)));
  const { rutasDelPaquete } = await importarTs('src/services/paqueteCompleto.ts', cache);
  const { rutaRemota, parteDe } = await importarTs('src/config/medios.ts', cache);
  const { getMediosPorPack } = await importarTs('src/data/repos/frases.ts', cache);
  const deLaApp = await rutasDelPaquete();
  const bajan = new Set(deLaApp);
  const packs = new Map([...(await getMediosPorPack())].map(([id, suyas]) => [id, [...new Set(suyas)].filter((r) => bajan.has(r)).map(rutaRemota)]));
  db.close();
  return { rutas: deLaApp.map(rutaRemota), partes: new Map(deLaApp.map((r) => [rutaRemota(r), parteDe(r)])), packs };
}
