/**
 * Importa un módulo TS puro de src/ desde un check: lo transpila con typescript y resuelve `@/` y rutas relativas.
 * Un módulo que importa un paquete (Expo, React Native) no es puro y truena aquí, a propósito. Con `reemplazos`
 * ({ 'src/data/cliente.ts': 'código JS' }) ese archivo, o ese paquete si la llave no
 * empieza con src/, se cambia por el código dado, para correr un repo sin Expo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const requerir = createRequire(path.join(ROOT, 'package.json'));
const ts = requerir('typescript');

function resolver(spec, desde) {
  const base = spec.startsWith('@/') ? path.join(ROOT, 'src', spec.slice(2)) : path.resolve(path.dirname(desde), spec);
  for (const c of [`${base}.ts`, path.join(base, 'index.ts')]) if (fs.existsSync(c)) return c;
  throw new Error(`no se pudo resolver ${spec} desde ${path.relative(ROOT, desde)}`);
}
/** Con conexión: quien prueba sin internet pone la suya (igual que en montar.mjs). */
const POR_OMISION = {
  'expo-network': `export const NetworkStateType = { NONE: 'NONE', WIFI: 'WIFI', ETHERNET: 'ETHERNET', CELLULAR: 'CELLULAR' };
    export const getNetworkStateAsync = async () => ({ type: 'WIFI', isConnected: true }); export const addNetworkStateListener = () => ({ remove() {} });`,
};
function cargar(archivo, cache) {
  if (cache.has(archivo)) return cache.get(archivo);
  let js = ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/(from\s+|import\()\s*(["'])([^"']+)\2/g, (_, pre, q, spec) => {
    if (cache.has(spec)) return `${pre}"${cache.get(spec)}"`;
    if (spec in POR_OMISION) return `${pre}"${aUrl(POR_OMISION[spec])}"`;
    if (!spec.startsWith('.') && !spec.startsWith('@/')) {
      throw new Error(`${path.relative(ROOT, archivo)} importa el paquete ${spec}: no es un módulo puro`);
    }
    return `${pre}"${cargar(resolver(spec, archivo), cache)}"`;
  });
  const url = `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
  cache.set(archivo, url);
  return url;
}

const aUrl = (js) => `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
const cacheComun = new Map();
/** Con `reemplazos` como Map ya armado (`cacheDe`), varias importaciones comparten los mismos módulos. */
export const cacheDe = (reemplazos) =>
  new Map(Object.entries(reemplazos).map(([r, js]) => [r.startsWith('src/') ? path.join(ROOT, r) : r, aUrl(js)]));
export function importarTs(rel, reemplazos) {
  const cache = reemplazos instanceof Map
    ? reemplazos
    : reemplazos
    ? new Map(Object.entries(reemplazos).map(([r, js]) => [r.startsWith('src/') ? path.join(ROOT, r) : r, aUrl(js)]))
    : cacheComun;
  return import(cargar(path.join(ROOT, rel), cache));
}
export const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** Una base sql.js con todas las migraciones reales y dos usuarios (1 y 2). */
export async function baseConMigraciones() {
  const SQL = await requerir('sql.js')();
  const { MIGRATIONS } = await importarTs('src/data/esquema.ts');
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');
  for (const m of MIGRATIONS) db.exec(m.sql);
  db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (1, 'uno', '', '', 0), (2, 'dos', '', '', 0);");
  return db;
}

export function consulta(db, texto, params = []) {
  const st = db.prepare(texto);
  st.bind(params);
  const out = [];
  while (st.step()) out.push(st.getAsObject());
  st.free();
  return out;
}
