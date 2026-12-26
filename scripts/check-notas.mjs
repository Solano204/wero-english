/**
 * Las notas propias de los temas de gramática, en sql.js con las migraciones reales:
 *
 *   node scripts/check-notas.mjs
 *
 *  - la migración v12 crea nota_tema con una fila por (usuario_id, tema_id): de ahí salió la copia a Mis notas;
 *  - las notas de un tema viven en la tabla `nota` (origen 'tema'), varias por tema, sin mezclar usuarios ni temas;
 *  - una nota vacía no se guarda; un tema sin nota (o sin la tabla, si la migración falló) devuelve vacío;
 *  - el borrado de cuenta se las lleva, también las de la tabla vieja;
 *  - se escriben en la hoja con «Guardar nota»: nada se guarda solo.
 *
 * Lo demás de Mis notas (la copia única, editar, fijar, filtros) está en check-mis-notas.mjs.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, baseConMigraciones, cacheDe, consulta, importarTs, leer } from './lib/importarTs.mjs';

const { MIGRATIONS, SCHEMA_VERSION } = await importarTs('src/data/esquema.ts');
const cache = cacheDe({
  'src/data/cliente.ts': `
    export const getDb = async () => globalThis.__conexion;
    export const esTablaInexistente = (e) => /\\bno such table\\b/i.test(e instanceof Error ? e.message : String(e));`,
});
const N = await importarTs('src/data/repos/misNotas.ts', cache);
const B = await importarTs('src/data/repos/borrado.ts', cache);

let total = 0;
const prueba = async (nombre, fn) => {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
};

const YO = 1;
const OTRO = 2;

async function nueva() {
  const db = await baseConMigraciones();
  globalThis.__conexion = {
    getAllAsync: async (q, p = []) => consulta(db, q, p),
    getFirstAsync: async (q, p = []) => consulta(db, q, p)[0] ?? null,
    runAsync: async (q, p = []) => {
      db.run(q, p);
      const changes = db.getRowsModified();
      return { changes, lastInsertRowId: consulta(db, 'SELECT last_insert_rowid() AS id;')[0].id };
    },
    withTransactionAsync: async (fn) => fn(),
  };
  return db;
}
const deTema = (id, texto, titulo = '') => ({ titulo, texto, etiquetas: [], origen: { tipo: 'tema', id, en: id, es: '' } });
const textos = async (usuario, tema) => (await N.notasDeTema(usuario, tema)).map((n) => n.texto);

/* ---------- pruebas ---------- */

await prueba('migración v12: crea nota_tema (usuario_id, tema_id, texto, editada_en) con llave por los dos, y está aplicada', () => {
  // Se busca la migración que crea la tabla, no la última: las versiones nuevas se agregan al final.
  const crean = MIGRATIONS.filter((m) => /CREATE TABLE IF NOT EXISTS nota_tema\b/.test(m.sql));
  assert.equal(crean.length, 1, 'una sola migración crea nota_tema');
  const [v12] = crean;
  assert.equal(v12.version, 12);
  assert.ok(SCHEMA_VERSION >= v12.version, 'la versión del esquema la incluye');
  const sql = v12.sql.replace(/\s+/g, ' ');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS nota_tema \(/);
  for (const c of ['usuario_id INTEGER NOT NULL', 'tema_id TEXT NOT NULL', 'texto TEXT NOT NULL', 'editada_en INTEGER NOT NULL']) {
    assert.ok(sql.includes(c), c);
  }
  assert.match(sql, /PRIMARY KEY \(usuario_id, tema_id\)/);
  assert.match(sql, /REFERENCES usuario\(id\) ON DELETE CASCADE/);
});

await prueba('las notas de un tema van en la tabla `nota`, varias por tema, sin mezclar usuarios ni temas', async () => {
  const db = await nueva();
  await N.crearNota(YO, deTema('presente_simple', 'do/does en preguntas'), 1000);
  await N.crearNota(YO, deTema('presente_simple', 'la -s de he, she, it'), 2000);
  await N.crearNota(YO, deTema('pasado_simple', 'did + verbo base'), 1000);
  await N.crearNota(OTRO, deTema('presente_simple', 'la nota de otra persona'), 1000);
  // Una de otro origen con el mismo id no es del tema.
  await N.crearNota(YO, { ...deTema('presente_simple', 'de una frase'), origen: { tipo: 'frase', id: 'presente_simple', en: '', es: '' } }, 3000);
  assert.deepEqual(await textos(YO, 'presente_simple'), ['la -s de he, she, it', 'do/does en preguntas'], 'las dos, la más reciente arriba');
  assert.deepEqual(await textos(YO, 'pasado_simple'), ['did + verbo base']);
  assert.deepEqual(await textos(OTRO, 'presente_simple'), ['la nota de otra persona']);
  assert.deepEqual(await textos(OTRO, 'pasado_simple'), []);
  assert.deepEqual([...(await N.temasConNota(YO))].sort(), ['pasado_simple', 'presente_simple']);
  assert.equal(consulta(db, 'SELECT count(*) AS n FROM nota_tema;')[0].n, 0, 'en la tabla vieja ya no se escribe');
  // Nadie más en la app escribe ni lee la tabla vieja: solo las migraciones la nombran.
  const conVieja = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).map((f) => `src/${String(f).replaceAll('\\', '/')}`)
    .filter((f) => /\.tsx?$/.test(f) && /\bnota_tema\b/.test(leer(f)));
  assert.deepEqual(conVieja, ['src/data/esquema.ts']);
});

await prueba('editar una nota la reemplaza en su lugar (una sola fila) y actualiza la fecha de edición', async () => {
  const db = await nueva();
  const id = await N.crearNota(YO, deTema('presente_simple', 'primera versión'), 1000);
  assert.equal(await N.editarNota(YO, id, deTema('presente_simple', 'segunda versión\ncon salto de línea'), 2000), true);
  assert.deepEqual(consulta(db, 'SELECT usuario_id, origen_id, texto, editada_en FROM nota;'), [
    { usuario_id: YO, origen_id: 'presente_simple', texto: 'segunda versión\ncon salto de línea', editada_en: 2000 },
  ]);
});

await prueba('una nota vacía (o solo espacios) no se guarda, y al borrar la última el tema deja de marcarse', async () => {
  const db = await nueva();
  assert.equal(await N.crearNota(YO, deTema('presente_simple', '   \n ')), null);
  assert.equal(consulta(db, 'SELECT count(*) AS n FROM nota;')[0].n, 0);
  assert.equal((await N.temasConNota(YO)).size, 0);
  const id = await N.crearNota(YO, deTema('presente_simple', 'algo'));
  assert.equal(await N.editarNota(YO, id, deTema('presente_simple', ' ')), false);
  assert.deepEqual(await textos(YO, 'presente_simple'), ['algo']);
  await N.borrarNota(YO, id);
  assert.equal((await N.temasConNota(YO)).size, 0);
});

await prueba('un tema sin nota devuelve vacío; sin la tabla (migración fallida) también, sin reventar', async () => {
  const db = await nueva();
  assert.deepEqual(await textos(YO, 'no_existe'), []);
  assert.equal((await N.temasConNota(YO)).size, 0);
  db.run('ALTER TABLE nota RENAME TO otra;');
  assert.deepEqual(await textos(YO, 'presente_simple'), []);
  assert.equal((await N.temasConNota(YO)).size, 0);
});

await prueba('el borrado de cuenta se lleva las notas del usuario y deja las de los demás', async () => {
  const db = await nueva();
  db.run("INSERT INTO nota_tema (usuario_id, tema_id, texto, editada_en) VALUES (1, 'a', 'vieja mía', 1), (2, 'a', 'vieja ajena', 1);");
  await N.crearNota(YO, deTema('presente_simple', 'mía'));
  await N.crearNota(YO, deTema('futuro_will', 'mía también'));
  await N.crearNota(OTRO, deTema('presente_simple', 'de otra persona'));
  await B.vaciarTablasDelUsuario(YO);
  assert.deepEqual(await textos(YO, 'presente_simple'), []);
  assert.equal((await N.temasConNota(YO)).size, 0);
  assert.deepEqual(await textos(OTRO, 'presente_simple'), ['de otra persona']);
  assert.deepEqual(consulta(db, 'SELECT texto FROM nota_tema;'), [{ texto: 'vieja ajena' }]);
  // borrarCuenta y borrarMisDatos pasan por vaciarTablasDelUsuario.
  const servicio = leer('src/services/cuenta/borrado.ts');
  assert.match(servicio, /async function vaciarUsuario[\s\S]*?await vaciarTablasDelUsuario\(usuarioId\)/);
  assert.match(servicio, /export async function borrarCuenta[\s\S]*?await vaciarUsuario\(usuarioId\)/);
});

await prueba('se escriben en la hoja, con «Guardar nota», y nada se guarda solo', () => {
  assert.match(leer('src/features/gramatica/screens/GramaticaTemaScreen.tsx'), /<MisNotas tema=\{tema\} \/>/);
  assert.match(leer('src/features/gramatica/hooks/useNotasTema.ts'), /nav\.navigate\('NotaRapida', \{ origen: origenDeTema\(tema\) \}\)/);
  assert.match(leer('src/features/notas/screens/NotaRapidaScreen.tsx'), /'Guardar nota'\}[\s\S]{0,120}onPress=\{guardar\}/);
  // Solo `guardar` escribe, y ningún efecto ni reloj la llama.
  const editor = leer('src/features/notas/hooks/useEditorNota.ts');
  const guardar = editor.slice(editor.indexOf('const guardar = async'));
  const resto = editor.slice(editor.indexOf('export function useEditorNota'), editor.indexOf('const guardar = async'));
  assert.match(guardar, /crearNota\([\s\S]*editarNota\(/);
  assert.doesNotMatch(resto, /crearNota\(|editarNota\(|guardar\(/);
});

console.log(`\ncheck:notas ${total} pruebas ok\n`);
