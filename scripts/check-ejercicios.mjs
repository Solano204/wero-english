/**
 * Resultados de los ejercicios de gramática (migración v17) y gramatica.json sin el campo viejo:
 *
 *   npm run check:ejercicios
 *
 *  - el SQL de src/data/repos/ejerciciosGramaticaSql.ts corre contra las migraciones reales en sql.js: guarda por
 *    (usuario, tema, ejercicio), cuenta intentos, uno resuelto no se des-resuelve, no mezcla usuarios y se borra
 *    con el usuario;
 *  - «Comprobar» guarda: la tarjeta llama al registro con el resultado;
 *  - ningún tema trae ya `error_tipico` (los 121 traen `errores`).
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs, leer } from './lib/importarTs.mjs';

const { MIGRATIONS, SCHEMA_VERSION } = await importarTs('src/data/esquema.ts');
const sql = await importarTs('src/data/repos/ejerciciosGramaticaSql.ts');

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const registrar = (db, u, tema, i, bien, t) => db.run(sql.SQL_REGISTRAR_EJERCICIO, sql.paramsRegistrar(u, tema, i, bien, t));
const leerTema = (db, u, tema) => sql.resultadosDeFilas(consulta(db, sql.SQL_RESULTADOS_TEMA, [u, tema]));

await prueba('la migración v17 crea ejercicio_gramatica y está aplicada', () => {
  const crean = MIGRATIONS.filter((m) => /CREATE TABLE IF NOT EXISTS ejercicio_gramatica\b/.test(m.sql));
  assert.equal(crean.length, 1);
  assert.equal(crean[0].version, 17);
  assert.ok(SCHEMA_VERSION >= 17);
});

await prueba('guarda cada ejercicio aparte, suma intentos y uno resuelto se queda resuelto', async () => {
  const db = await baseConMigraciones();
  registrar(db, 1, 'g_001', 0, false, 10);
  registrar(db, 1, 'g_001', 0, true, 20);
  registrar(db, 1, 'g_001', 0, false, 30);
  registrar(db, 1, 'g_001', 2, false, 40);
  const r = leerTema(db, 1, 'g_001');
  assert.deepEqual(r.get(0), { resuelto: true, intentos: 3 });
  assert.deepEqual(r.get(2), { resuelto: false, intentos: 1 });
  assert.equal(r.has(1), false);
  assert.equal(sql.resumenResultados(r, 4), '1 de 4 resueltos');
  assert.equal(sql.resumenResultados(new Map(), 4), null);
});

await prueba('no mezcla usuarios ni temas, y se borra con el usuario', async () => {
  const db = await baseConMigraciones();
  registrar(db, 1, 'g_001', 0, true, 1);
  registrar(db, 2, 'g_001', 0, false, 1);
  registrar(db, 1, 'g_002', 0, false, 1);
  assert.equal(leerTema(db, 2, 'g_001').get(0).resuelto, false);
  assert.equal(leerTema(db, 1, 'g_002').get(0).resuelto, false);
  db.run('DELETE FROM usuario WHERE id = 1;');
  assert.equal(consulta(db, 'SELECT COUNT(*) AS n FROM ejercicio_gramatica WHERE usuario_id = 1;')[0].n, 0);
  assert.throws(() => db.run("INSERT INTO ejercicio_gramatica VALUES (2, 'g', -1, 1, 1, 0);"));
  assert.throws(() => db.run("INSERT INTO ejercicio_gramatica VALUES (2, 'g', 0, 2, 1, 0);"));
});

await prueba('«Comprobar» guarda el resultado y la lista recibe el tema', () => {
  const t = leer('src/features/gramatica/components/EjercicioHueco.tsx');
  assert.match(t, /alComprobar\(calificadas\.every\(Boolean\)\)/);
  assert.match(t, /alComprobar=\{\(bien\) => registrar\(i, bien\)\}/);
  assert.match(leer('src/features/gramatica/hooks/useEjerciciosTema.ts'), /registrarEjercicio\(usuarioId, temaId, indice, resuelto\)/);
  assert.match(leer('src/features/gramatica/screens/GramaticaTemaScreen.tsx'), /<ListaEjercicios temaId=\{tema\.id\}/);
});

await prueba('gramatica.json ya no trae error_tipico y los 121 temas traen errores', () => {
  const { temas } = JSON.parse(leer('assets/data/gramatica.json'));
  assert.equal(temas.length, 121);
  assert.deepEqual(temas.filter((t) => 'error_tipico' in t).map((t) => t.id), []);
  assert.deepEqual(temas.filter((t) => !t.errores?.length).map((t) => t.id), []);
  assert.doesNotMatch(leer('src/types/lenguaje.ts'), /error_tipico/);
});

console.log(`\ncheck:ejercicios ${total} pruebas ok`);
