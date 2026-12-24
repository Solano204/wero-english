/**
 * Where a media path lives, asked the way the app asks: first the APK (the generated map, and the file really on
 * disk), then the bucket at the path the app requests (`rutaRemota`, from src/config/medios.ts). The bucket is read
 * from its snapshot, scripts/r2-inventario.txt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { importarTs, ROOT } from './importarTs.mjs';

const { rutaRemota, rutaLenta } = await importarTs('src/config/medios.ts');
const { filasAudioEscenario, filasAudioOpciones } = await importarTs('src/data/escenariosRutas.ts');

export { rutaRemota };
export const DATOS = path.join(ROOT, 'assets', 'data');
const ES_MEDIO = /^(aud|img)\/[^\s"]+\.(mp3|m4a|webp|png|jpg)$/;

export const leerJson = (archivo) => JSON.parse(fs.readFileSync(archivo, 'utf8'));

/** Every JSON under assets/data, as [name relative to assets/data, parsed content]. */
export function jsonDeDatos(dir = DATOS) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return jsonDeDatos(completo);
    if (!e.name.endsWith('.json')) return [];
    return [[path.relative(DATOS, completo).split(path.sep).join('/'), leerJson(completo)]];
  });
}

function cadenasDeMedio(nodo) {
  if (typeof nodo === 'string') return ES_MEDIO.test(nodo) ? [nodo] : [];
  if (!nodo || typeof nodo !== 'object') return [];
  return Object.values(nodo).flatMap(cadenasDeMedio);
}

/**
 * Every media path the content can ask for: any media string at any depth of any data file, plus the two paths
 * the app derives by rule instead of reading (slow catalogue audio, scenario audio). Map of path -> source file.
 */
export function rutasQuePideLaApp() {
  const rutas = new Map();
  for (const [nombre, json] of jsonDeDatos()) {
    for (const r of cadenasDeMedio(json)) rutas.set(r, nombre);
    if (nombre === 'catalogo.json') {
      for (const e of json.entries) if (e.audio_en) rutas.set(rutaLenta(e.audio_en), `${nombre} (lento)`);
    }
    if (nombre.startsWith('escenarios/')) {
      for (const f of [...filasAudioEscenario(json), ...filasAudioOpciones(json)]) rutas.set(f.archivo, nombre);
    }
  }
  return rutas;
}

/** Paths the generated map (src/assets/medios/*.ts) ships inside the APK. */
export function mapaEmpaquetado() {
  const dir = path.join(ROOT, 'src', 'assets', 'medios');
  const rutas = new Set();
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
    for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^\s*'((?:img|aud)\/[^']+)':/gm)) rutas.add(m[1]);
  }
  return rutas;
}

export function fotoDelBucket() {
  const foto = path.join(ROOT, 'scripts', 'r2-inventario.txt');
  return new Set(fs.readFileSync(foto, 'utf8').split(/\r?\n/).filter(Boolean));
}

export const enDisco = (ruta) => fs.existsSync(path.join(ROOT, 'assets', ruta));

/** 'apk', 'r2' or null: the first place the app would find this path. */
export function hogarDe(ruta, mapa, foto) {
  if (mapa.has(ruta) && enDisco(ruta)) return 'apk';
  if (foto.has(rutaRemota(ruta))) return 'r2';
  return null;
}

let hechas = 0;
export function prueba(nombre, fn) {
  fn();
  hechas++;
  console.log(`  ok  ${nombre}`);
}
export const cuantas = () => hechas;

/** A readable failure: how many, and the first few. */
export function lista(titulo, casos) {
  const muestra = casos.slice(0, 8).map((c) => `\n    ${c}`).join('');
  return `${titulo}: ${casos.length}${muestra}${casos.length > 8 ? `\n    … y ${casos.length - 8} más` : ''}`;
}
