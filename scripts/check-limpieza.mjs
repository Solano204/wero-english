/**
 * La limpieza de lenguaje del 28 dic 2026:
 *
 *   npm run check:limpieza
 *
 *  - ningún texto activo trae groserías, y ninguna frase activa pasa de vulgaridad 1;
 *  - una frase retirada no sale en ninguna consulta, ni con el Modo limpio apagado;
 *  - quien ya tenía la app recibe el catálogo nuevo al abrirla y conserva todo su avance (seedCatalog real contra SQLite);
 *  - con el Modo limpio no sale nada marcado: rutina, listas, Shadowing, Phrasal, atoradas, avisos y clips.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { importarTs, leer, ROOT } from './lib/importarTs.mjs';
import { jsonDeDatos } from './lib/hogarMedios.mjs';
import { clipLimpio, NO_LIMPIOS, RETIRADOS } from './lib/groserias.mjs';

const cola = await importarTs('src/data/repos/cola.ts');
const azar = await importarTs('src/data/repos/palabraAzarSql.ts');
const { SQL_ENTRADAS_SHADOWING } = await importarTs('src/data/repos/shadowingSql.ts');
const { frasesShadowing } = await importarTs('src/domain/shadowing.ts');
const { MIGRATIONS } = await importarTs('src/data/esquema.ts');
const { HUELLA_CATALOGO } = await importarTs('src/data/resumenContenido.ts');

const { entries } = JSON.parse(leer('assets/data/catalogo.json'));
const retiradas = entries.filter((e) => String(e.revisar_motivo).startsWith('retirada_'));
const activas = entries.filter((e) => e.is_canonical && !e.revisar);
const marcadas = new Set(activas.filter((e) => e.vulgaridad > 0).map((e) => e.id));

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const GROSERIA =
  /(?<![\p{L}\p{N}])(\w*fuck\w*|\w*shit\w*|bitch\w*|\w*asshole\w*|(bad|dumb|jack)?ass|(god)?damn\w*|(?<!Tom, )dicks?|cunts?|crap\w*|piss\w*|screw(ed|ing|s)? up|porn\w*|sexy?|cocaine|heroin|meth|mierda\w*|ching(a|ó|o|ar|ada|ado|adera)\w*|encabron\w*|pendej\w*|cabr[oó]n\w*|vergas?|culos?|put[oa]s?|jod(a|e|er|ete|id[oa]s?)|desmadre\w*|madr(iza|azo)s?|cag(ar|ada|ué|aste|ó)|porno\w*|besuque\w*|mari(h|g)uana|coca[ií]na|hero[ií]na)(?![\p{L}\p{N}])/iu;

function textos(nodo, ruta, out) {
  if (typeof nodo === 'string') out.push([ruta, nodo]);
  else if (Array.isArray(nodo)) nodo.forEach((x, i) => textos(x, `${ruta}[${i}]`, out));
  else if (nodo && typeof nodo === 'object') for (const [k, v] of Object.entries(nodo)) if (k !== 'vulgar_marks') textos(v, `${ruta}.${k}`, out);
  return out;
}

await prueba('ningún texto activo trae groserías', () => {
  const fallas = [];
  for (const [nombre, json] of jsonDeDatos()) {
    if (['clips.json', 'cazala_entradas.json', 'marcas.json', 'confusiones_voz.json'].includes(nombre)) continue;
    const nodo = nombre === 'catalogo.json' ? activas.map((e) => ({ ...e, id: String(e.id) })) : json;
    for (const [ruta, texto] of textos(nodo, nombre, [])) if (GROSERIA.test(texto)) fallas.push(`${ruta}: ${texto.slice(0, 90)}`);
  }
  assert.deepEqual(fallas, []);
});

await prueba('ninguna sección que se ve nombra drogas ni una serie, y nada menciona a un pueblo por error de pronunciación', () => {
  // La sección sale en el detalle de la frase, en «Dónde vive» (clasificación de Google Play, 30 dic 2026).
  assert.deepEqual([...new Set(activas.map((e) => e.block))].filter((b) => /\bdrogas?\b|shameless/i.test(b)), []);
  const { errores } = JSON.parse(leer('assets/data/errores.json'));
  assert.deepEqual([...activas, ...errores].filter((x) => /\bjews?\b|judí[oa]s?/i.test(JSON.stringify(x))).map((x) => x.id), []);
});

await prueba('ninguna frase activa pasa de vulgaridad 1 y las retiradas siguen en el catálogo, apagadas', () => {
  assert.deepEqual(activas.filter((e) => e.vulgaridad > 1).map((e) => e.id), []);
  assert.ok(retiradas.length >= 119, `solo quedan ${retiradas.length} retiradas: si se borra la fila se borra el avance`);
  assert.ok(retiradas.every((e) => e.revisar));
  assert.ok(retiradas.some((e) => e.id === 1735 && e.revisar_motivo === 'retirada_letra_cancion'));
  const enNiveles = Object.values(JSON.parse(leer('assets/data/niveles.json')).juegos).flatMap((j) => j.bandas.flatMap((b) => b.ids));
  const ids = new Set(activas.map((e) => e.id));
  assert.deepEqual(enNiveles.filter((id) => !ids.has(id)), [], 'los juegos piden frases que ya no salen');
});

/* ---------- la base de un teléfono que ya tenía la app ---------- */

const AHORA = Date.UTC(2026, 11, 28, 18);
const RETIRADA = retiradas.find((e) => e.tipo !== 'regla_fonetica').id;
const EDITADA = 2209;
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
for (const m of MIGRATIONS) db.exec(m.sql);
db.exec("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (1, 'uno', '', '', 0);");
{
  // Lo que traía el catálogo de antes: sin las frases nuevas, la retirada todavía activa y la editada con su texto viejo.
  db.exec(`ATTACH DATABASE '${path.join(ROOT, 'assets/data/catalogo.db').replaceAll('\\', '/').replaceAll("'", "''")}' AS s;`);
  const cols = db.prepare('PRAGMA s.table_info(entrada);').all().map((c) => `"${c.name}"`).join(',');
  db.exec(`INSERT INTO entrada (${cols}) SELECT ${cols} FROM s.entrada WHERE id <= 3764;`);
  db.exec('DETACH DATABASE s;');
  db.exec(`UPDATE entrada SET revisar = 0 WHERE id IN (${retiradas.map((e) => e.id).join(',')});`);
  db.exec(`UPDATE entrada SET phrase = 'vieja', vulgaridad = 2 WHERE id = ${EDITADA};`);
  db.exec("INSERT INTO app_meta (clave, valor) VALUES ('catalog_version', '9:3751:110342');");
}
const TARJETA = db.prepare(`INSERT INTO tarjeta (usuario_id, entry_id, repeticiones, intervalo, facilidad, vence_en, ultimo_repaso, fallos, aciertos, dominada, favorito)
  VALUES (1, ?, 4, 12, 2.3, ?, ?, 5, 9, 0, 1);`);
const conAvance = [RETIRADA, EDITADA, ...[...marcadas].slice(0, 5)];
for (const id of conAvance) TARJETA.run(id, AHORA - 86_400_000, AHORA - 3 * 86_400_000);
const avance = () => db.prepare('SELECT * FROM tarjeta ORDER BY entry_id;').all().map((f) => ({ ...f }));
const antes = avance();

globalThis.__db = {
  getFirstAsync: async (q, p = []) => db.prepare(q).get(...p) ?? null,
  getAllAsync: async (q, p = []) => db.prepare(q).all(...p),
  runAsync: async (q, p = []) => db.prepare(q).run(...p),
  execAsync: async (q) => db.exec(q),
  withTransactionAsync: async (fn) => {
    db.exec('BEGIN;');
    try {
      await fn();
      db.exec('COMMIT;');
    } catch (e) {
      db.exec('ROLLBACK;');
      throw e;
    }
  },
};
globalThis.require = () => 1;
const { seedCatalog } = await importarTs('src/data/semilla/sembrar.ts', {
  'src/data/cliente.ts': 'export const getDb = async () => globalThis.__db;',
  'src/data/repos/ajustes.ts': `export const getAppMeta = async (k) => (await globalThis.__db.getFirstAsync('SELECT valor FROM app_meta WHERE clave = ?;', [k]))?.valor ?? null;
    export const setAppMeta = async (k, v) => { await globalThis.__db.runAsync('INSERT INTO app_meta (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor;', [k, v]); };`,
  'src/data/repos/distractores.ts': 'export const vaciarDistractores = () => {};',
  'expo-asset': `export const Asset = { fromModule: () => ({ downloadAsync: async () => ({ localUri: ${JSON.stringify(encodeURI(`file://${path.join(ROOT, 'assets/data/catalogo.db').replaceAll('\\', '/')}`))} }) }) };`,
});

await prueba('quien ya tenía la app recibe el catálogo nuevo una sola vez y no pierde nada de su avance', async () => {
  assert.notEqual(HUELLA_CATALOGO, '9:3751:110342', 'sin subir la versión, el teléfono se queda con las frases viejas');
  assert.equal((await seedCatalog()).skipped, false);
  assert.deepEqual(avance(), antes, 'cambió o se perdió avance');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM entrada;').get().n, entries.length);
  assert.equal(db.prepare('SELECT revisar FROM entrada WHERE id = ?;').get(RETIRADA).revisar, 1);
  const editada = db.prepare('SELECT phrase, vulgaridad FROM entrada WHERE id = ?;').get(EDITADA);
  assert.deepEqual({ ...editada }, { phrase: entries.find((e) => e.id === EDITADA).phrase, vulgaridad: 0 });
  assert.equal((await seedCatalog()).skipped, true, 'se resiembra en cada arranque');
});

const correr = ({ sql, params }) => db.prepare(sql).all(...params);
const filtro = (modoLimpio) => ({ modoLimpio, niveles: [] });
const consultas = (limpio) => ({
  vencidas: correr(cola.consultaVencidas(1, filtro(limpio), 10_000, AHORA)),
  nuevas: correr(cola.consultaNuevas(1, 7, filtro(limpio), 10_000)),
  mazo: correr(cola.consultaLista(1, 'mazo', filtro(limpio), 10_000)),
  atoradas: correr(cola.consultaLista(1, 'atoradas', filtro(limpio), 10_000)),
  seMeAtoran: correr(cola.consultaAtoradas(1, filtro(limpio), 3, 10_000)),
  shadowing: frasesShadowing(db.prepare(SQL_ENTRADAS_SHADOWING).all(), limpio, (r) => r),
});

await prueba('una frase retirada no sale en ninguna consulta ni cuenta como pendiente, ni sin Modo limpio', () => {
  const fuera = new Set(retiradas.map((e) => e.id));
  for (const limpio of [false, true]) {
    for (const [nombre, filas] of Object.entries(consultas(limpio))) {
      assert.ok(filas.length > 0, `${nombre} salió vacía: la prueba no prueba nada`);
      assert.deepEqual(filas.filter((f) => fuera.has(f.id)).map((f) => f.id), [], nombre);
    }
  }
  assert.equal(correr(cola.consultaContarVencidas(1, filtro(false), AHORA))[0].n, conAvance.length - 1);
});

await prueba('con Modo limpio ninguna consulta trae algo marcado; sin él, sí', () => {
  for (const [nombre, filas] of Object.entries(consultas(true))) assert.deepEqual(filas.filter((f) => marcadas.has(f.id)).map((f) => f.id), [], nombre);
  for (const [nombre, filas] of Object.entries(consultas(false))) assert.ok(filas.some((f) => marcadas.has(f.id)), `${nombre} debería traer las marcadas`);
  const azarosas = new Set(Array.from({ length: 30 }, () => correr(azar.consultaAzar(1)).map((f) => f.phrase)).flat());
  for (const e of entries) if (e.vulgaridad > 0 || e.revisar) assert.ok(!azarosas.has(e.phrase) || activas.some((a) => a.phrase === e.phrase && !a.vulgaridad), `«Al azar» sacó ${e.phrase}`);
});

await prueba('las opciones falsas nunca muestran una frase marcada ni retirada', () => {
  const codigo = leer('src/data/repos/distractores.ts');
  assert.equal([...codigo.matchAll(/is_canonical = 1 AND revisar = 0 AND vulgaridad = 0/g)].length, 2, 'las dos listas de opciones filtran');
  const fuera = new Set(entries.filter((e) => e.vulgaridad > 0 || e.revisar).map((e) => String(e.id)));
  for (const { id, distractores } of db.prepare('SELECT id, distractores FROM entrada;').all()) {
    assert.deepEqual((distractores ?? '').split(',').filter((d) => fuera.has(d)), [], `opciones de la ${id}`);
  }
});

await prueba('Phrasal, avisos y clips usan el mismo criterio', () => {
  for (const f of ['src/features/phrasal/hooks/usePhrasal.ts', 'src/features/phrasal/hooks/usePhrasalVerbo.ts']) assert.match(leer(f), /!\(modoLimpio && v\.vulgaridad > 0\)/, f);
  assert.equal(JSON.parse(leer('assets/data/notificaciones.json')).reglas.max_vulgaridad, 0);
  assert.match(leer('src/services/notificaciones.ts'), /getStuckEntries\(ctx\.usuarioId, \{ \.\.\.ctx\.filter, modoLimpio: true \}/);
  const clips = JSON.parse(leer('assets/data/clips.json'));
  assert.deepEqual(clips.filter((c) => RETIRADOS.has(c.id)), []);
  for (const id of NO_LIMPIOS) assert.equal(clips.find((c) => c.id === id)?.limpio, false, id);
  for (const c of clips) assert.equal(c.limpio, clipLimpio(c), `${c.id}: corre npm run build:clips`);
});

console.log(`\ncheck:limpieza ${total} pruebas ok (${retiradas.length} retiradas, ${marcadas.size} marcadas, ${activas.length} activas)`);
