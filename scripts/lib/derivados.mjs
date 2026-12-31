/**
 * Los derivados de assets/data que la app usa en vez de evaluar los JSON grandes al abrir. Los escribe
 * scripts/build-derivados.mjs (npm run build:derivados) y los revisa check:data: tienen que coincidir con los JSON.
 *
 *  - src/data/resumenContenido.ts: conteos y la huella del catálogo (lo que Boot y Practicar necesitan).
 *  - assets/data/cazala_entradas.json: las entradas del catálogo que usan las rondas de Cázala.
 *  - assets/data/catalogo.db: la tabla `entrada` ya armada, para sembrar la base copiándola (ver data/semilla).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const RUTA_RESUMEN = 'src/data/resumenContenido.ts';
export const RUTA_CAZALA = 'assets/data/cazala_entradas.json';
export const RUTA_DB = 'assets/data/catalogo.db';
/**
 * Lo que dice catalogo.db de sí mismo, en JSON al lado. Lo escribe construirDb junto con la base: con Node 20 (sin
 * node:sqlite) check:data y build:derivados lo leen para saber si la base de Git sigue al día con catalogo.json.
 */
export const RUTA_META_DB = 'assets/data/catalogo.db.json';

async function sqlite() {
  try {
    return (await import('node:sqlite')).DatabaseSync;
  } catch {
    return null;
  }
}

function leerMetaJson(root) {
  const f = path.join(root, RUTA_META_DB);
  if (!fs.existsSync(f) || !fs.existsSync(path.join(root, RUTA_DB))) return null;
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch {
    return null;
  }
}

const leer = (root, nombre) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'assets/data', nombre), 'utf8'));
  } catch {
    return null;
  }
};

/** Las columnas de `entrada` que trae el catálogo, en el orden en que se siembran. */
export const COLUMNAS = [
  'id', 'phrase', 'phrase_tts', 'phrase_alt', 'ipa', 'ipa_note',
  'spanish', 'spanish_main', 'es_neutro', 'note',
  'topic', 'block', 'volume', 'tipo', 'nivel', 'vigencia', 'registro',
  'tiempo_verbal', 'word_count',
  'vulgaridad', 'vulgaridad_en', 'vulgaridad_es', 'vulgar_marks',
  'no_usar_cuando',
  'pack_id', 'mundo', 'pack_final',
  'duplicate_of', 'is_canonical', 'revisar',
  'escena_imagen', 'completar_palabra', 'completar_distractores',
  'regla_grupo', 'palabras_practica', 'audio_en', 'audio_es', 'imagen', 'especializado', 'distractores',
];

/** Seeded PRNG (mulberry32): one fresh seed per build, recorded in meta. */
const generador = (n) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** src/domain/distractores.ts transpiled in memory, the same way check:distractores loads it. */
async function dominioDistractores(root) {
  const ts = (await import('typescript')).default;
  const cargar = (rel, sustituir = (s) => s) => {
    const js = ts.transpileModule(sustituir(fs.readFileSync(path.join(root, rel), 'utf8')), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  };
  globalThis.__texto = await cargar('src/domain/texto.ts');
  return cargar('src/domain/distractores.ts', (s) =>
    s.replace(/import \{ levenshtein, mismoTexto \} from '@\/domain\/texto';/, 'const { levenshtein, mismoTexto } = globalThis.__texto;'),
  );
}

/** Short list of distractor candidates per entry (ids joined by commas), over the same pool the app builds. */
async function listasCortas(root, entries, semilla) {
  const D = await dominioDistractores(root);
  const comoEntrada = (e) => ({ id: e.id, phrase: e.phrase, spanish: e.spanish_main, wordCount: e.word_count, pack: e.pack_final, mundo: e.mundo });
  const pool = D.prepararPool(entries.filter((e) => e.is_canonical && !e.revisar && !e.vulgaridad).map(comoEntrada));
  const azar = generador(semilla);
  return new Map(entries.map((e) => [e.id, D.listaCorta(comoEntrada(e), pool, D.TAM_LISTA_CORTA, azar).join(',')]));
}

/** Una entrada del JSON como fila de `entrada` (mismos valores que sembraba la app). */
export function fila(e) {
  return [
    e.id, e.phrase, e.phrase_tts, e.phrase_alt, e.ipa, e.ipa_note,
    e.spanish, e.spanish_main, e.es_neutro, e.note,
    e.topic, e.block, e.volume, e.tipo, e.nivel, e.vigencia, e.registro,
    e.tiempo_verbal, e.word_count,
    e.vulgaridad, e.vulgaridad_en, e.vulgaridad_es,
    JSON.stringify(e.vulgar_marks ?? []),
    e.no_usar_cuando,
    e.pack_id, e.mundo, e.pack_final,
    e.duplicate_of, e.is_canonical ? 1 : 0, e.revisar ? 1 : 0,
    e.escena_imagen, e.completar_palabra,
    JSON.stringify(e.completar_distractores ?? []),
    e.regla_grupo,
    JSON.stringify(e.palabras_practica ?? []),
    e.audio_en, e.audio_es, e.imagen, e.especializado,
  ].map((v) => (v === undefined ? null : v));
}

/**
 * Huella del catálogo: versión de esquema + conteo + suma de longitudes de audio_en/audio_es. Es la misma que
 * guardaba la app al sembrar (app_meta.catalog_version), así que una instalación existente no se resiembra por el
 * cambio de método.
 */
export function huellaCatalogo(catalog) {
  let audioLen = 0;
  for (const e of catalog.entries) audioLen += (e.audio_en?.length ?? 0) + (e.audio_es?.length ?? 0);
  return `${catalog.schema_version}:${catalog.entries.length}:${audioLen}`;
}

/** sha256 del catalogo.json: catalogo.db lo guarda para que check:data sepa si quedó viejo. */
export function hashCatalogo(root = process.cwd()) {
  const f = path.join(root, 'assets/data/catalogo.json');
  return fs.existsSync(f) ? crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') : '';
}

const catalogoDe = (root) => {
  const c = leer(root, 'catalogo.json');
  return c && Array.isArray(c.entries) ? c : { schema_version: 0, entries: [] };
};

export function textoResumen(root = process.cwd()) {
  const phrasal = leer(root, 'phrasal_verbs.json');
  const verbos = Array.isArray(phrasal?.verbos) ? phrasal.verbos.length : 0;
  const catalogo = catalogoDe(root);
  return `// GENERADO POR scripts/build-derivados.mjs — NO EDITAR A MANO
// Corre "npm run build:derivados" después de cambiar los JSON de assets/data (check:data avisa si quedó viejo).

/** Cuántos phrasal verbs trae phrasal_verbs.json: el dato del renglón de Phrasal en Practicar, sin cargar el JSON. */
export const PHRASAL_VERBOS: number = ${verbos};

/** Cuántas entradas trae el catálogo (assets/data/catalogo.db). */
export const ENTRADAS_CATALOGO: number = ${catalogo.entries.length};

/** Cuántas de esas puede ver la persona: las mismas que cuenta la base (data/repos/cola.ts), sin duplicadas ni retiradas. */
export const FRASES_VISIBLES: number = ${catalogo.entries.filter((e) => e.is_canonical && !e.revisar).length};

/** La huella del catálogo: si la base guardó otra, Boot vuelve a sembrar desde catalogo.db. */
export const HUELLA_CATALOGO: string = ${JSON.stringify(huellaCatalogo(catalogo))};
`;
}

/** Las entradas que usan las rondas de Cázala (opciones, reducciones y distractores), en orden de id. */
export function textoCazala(root = process.cwd()) {
  const contracciones = leer(root, 'contracciones.json');
  const ids = new Set();
  for (const it of contracciones?.cazala ?? []) {
    for (const k of ['opciones', 'reducciones', 'distractores']) for (const id of it[k] ?? []) ids.add(id);
  }
  const entradas = catalogoDe(root).entries.filter((e) => ids.has(e.id)).sort((a, b) => a.id - b.id);
  return JSON.stringify({ generado_de: 'catalogo.json + contracciones.json', entries: entradas }) + '\n';
}

/** La semilla de las listas cortas: versionada en catalogo.db.json y cambiada a mano, una por release, no por build. */
function semillaGuardada(root) {
  const f = path.join(root, RUTA_META_DB);
  const semilla = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).semilla_distractores : undefined;
  if (!Number.isInteger(semilla)) throw new Error(`${RUTA_META_DB} no trae semilla_distractores (un entero): ponla a mano.`);
  return semilla;
}

/** Arma catalogo.db (necesita node:sqlite, Node 22.13 o más nuevo). */
export async function construirDb(root = process.cwd()) {
  const DatabaseSync = await sqlite();
  if (!DatabaseSync) {
    // Unreachable from build:derivados since it exits on Node < 22.13; kept for any other caller of construirDb.
    // Node 20: no se puede armar la base, pero si catalogo.json no cambió, la de Git ya es la correcta.
    const meta = leerMetaJson(root);
    if (meta && meta.sha256 === hashCatalogo(root)) return { entradas: meta.entradas, reusada: true };
    throw new Error(
      `catalogo.json cambió y rearmar catalogo.db necesita Node 22.13 o más nuevo (tienes ${process.version}). ` +
        'Instala Node 22 LTS y vuelve a correr npm run build:derivados.',
    );
  }
  const semilla = semillaGuardada(root);
  const destino = path.join(root, RUTA_DB);
  fs.rmSync(destino, { force: true });
  const db = new DatabaseSync(destino);
  db.exec(`CREATE TABLE entrada (${COLUMNAS.join(', ')});`);
  db.exec('CREATE TABLE meta (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);');
  const catalogo = catalogoDe(root);
  const cortas = await listasCortas(root, catalogo.entries, semilla);
  const insertar = db.prepare(`INSERT INTO entrada VALUES (${COLUMNAS.map(() => '?').join(', ')});`);
  db.exec('BEGIN;');
  for (const e of catalogo.entries) insertar.run(...fila(e), cortas.get(e.id) ?? null);
  const meta = db.prepare('INSERT INTO meta VALUES (?, ?);');
  meta.run('huella', huellaCatalogo(catalogo));
  meta.run('sha256', hashCatalogo(root));
  meta.run('semilla_distractores', String(semilla));
  db.exec('COMMIT;');
  db.exec('VACUUM;');
  db.close();
  const resumen = { sha256: hashCatalogo(root), huella: huellaCatalogo(catalogo), entradas: catalogo.entries.length, semilla_distractores: semilla };
  fs.writeFileSync(path.join(root, RUTA_META_DB), JSON.stringify(resumen, null, 2) + '\n', 'utf8');
  return { entradas: catalogo.entries.length, reusada: false };
}

/** Lo que dice catalogo.db de sí mismo (para check:data), o null si no existe o no se puede abrir. */
export async function metaDb(root = process.cwd()) {
  const f = path.join(root, RUTA_DB);
  if (!fs.existsSync(f)) return null;
  const DatabaseSync = await sqlite();
  // Sin node:sqlite (Node 20) se confía en el resumen que se escribió junto con la base.
  if (!DatabaseSync) return leerMetaJson(root);
  try {
    const db = new DatabaseSync(f, { readOnly: true });
    const meta = Object.fromEntries(db.prepare('SELECT clave, valor FROM meta;').all().map((r) => [r.clave, r.valor]));
    const n = db.prepare('SELECT COUNT(*) AS n FROM entrada;').get().n;
    db.close();
    return { ...meta, entradas: n };
  } catch {
    return null;
  }
}
