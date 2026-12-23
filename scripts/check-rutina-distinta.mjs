/**
 * La rutina del día no repite las frases de los últimos días mientras haya otras:
 *
 *   npm run check:rutina-distinta
 *
 *  - armarRutina deja fuera las recientes y solo las usa cuando no alcanza;
 *  - el SQL de src/data/repos/rutinaSql.ts corre contra las migraciones reales en sql.js: junta los ids de los
 *    últimos DIAS_SIN_REPETIR días, sin hoy, sin días más viejos y sin otros usuarios;
 *  - el ORDER BY deja las recientes al final;
 *  - repos/rutina.ts usa todo eso en las tres consultas y se lo pasa a armarRutina.
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs, leer } from './lib/importarTs.mjs';

const { armarRutina, DIAS_SIN_REPETIR, TOTAL_RUTINA, RUTINA_NO_DOMINADAS } = await importarTs('src/domain/rutina.ts');
const sql = await importarTs('src/data/repos/rutinaSql.ts');

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}
const items = (desde, n) => Array.from({ length: n }, (_, i) => ({ entry: { id: desde + i } }));
const ids = (r) => r.map((x) => x.entry.id);

await prueba('con frases de sobra, ninguna reciente entra', () => {
  const noDom = items(1, 20);
  const vistas = items(100, 20);
  const recientes = new Set([1, 2, 3, 4, 5, 100, 101]);
  const r = ids(armarRutina(noDom, vistas, [], TOTAL_RUTINA, RUTINA_NO_DOMINADAS, recientes));
  assert.equal(r.length, TOTAL_RUTINA);
  assert.equal(r.filter((id) => recientes.has(id)).length, 0);
  assert.equal(r.filter((id) => id < 100).length, RUTINA_NO_DOMINADAS);
});

await prueba('prefiere una distinta del otro grupo antes que repetir', () => {
  const noDom = items(1, 7);
  const vistas = items(100, 10);
  const recientes = new Set([1, 2, 3, 4, 5, 6, 7]);
  const r = ids(armarRutina(noDom, vistas, [], TOTAL_RUTINA, RUTINA_NO_DOMINADAS, recientes));
  assert.deepEqual(r.sort((a, b) => a - b), ids(vistas));
});

await prueba('si no alcanzan las distintas, completa con recientes y no duplica', () => {
  const noDom = items(1, 6);
  const recientes = new Set([1, 2, 3, 4]);
  const r = ids(armarRutina(noDom, [], items(1, 6), TOTAL_RUTINA, RUTINA_NO_DOMINADAS, recientes));
  assert.deepEqual(r.slice(0, 2), [5, 6]);
  assert.deepEqual([...r].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6]);
});

await prueba('el SQL junta los últimos días: sin hoy, sin los viejos, sin otro usuario', async () => {
  const db = await baseConMigraciones();
  const hoy = new Date(2026, 11, 22, 0, 30).getTime();
  const ins = (u, dia, lista) => db.run('INSERT INTO rutina_diaria (usuario_id, dia, entry_ids) VALUES (?, ?, ?);', [u, dia, JSON.stringify(lista)]);
  ins(1, '2026-12-22', [1]);
  ins(1, '2026-12-21', [2, 3]);
  ins(1, '2026-12-15', [4, 3]);
  ins(1, '2026-12-14', [5]);
  ins(2, '2026-12-20', [6]);
  assert.equal(DIAS_SIN_REPETIR, 7);
  assert.deepEqual(sql.paramsRecientes(1, hoy), [1, '2026-12-15', '2026-12-22']);
  const r = consulta(db, sql.SQL_RECIENTES, sql.paramsRecientes(1, hoy)).map((f) => f.id).sort((a, b) => a - b);
  assert.deepEqual(r, [2, 3, 4]);
});

await prueba('el ORDER BY deja las recientes al final', async () => {
  const db = await baseConMigraciones();
  db.run('CREATE TEMP TABLE t (id INTEGER);');
  for (let i = 1; i <= 30; i++) db.run('INSERT INTO t VALUES (?);', [i]);
  const recientes = Array.from({ length: 25 }, (_, i) => i + 1);
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const r = consulta(db, `SELECT e.id FROM t e ORDER BY ${sql.ORDEN_NO_RECIENTES} LIMIT 5;`, [JSON.stringify(recientes)]);
    assert.deepEqual(r.map((f) => f.id).sort((a, b) => a - b), [26, 27, 28, 29, 30]);
  }
  assert.equal(consulta(db, `SELECT e.id FROM t e ORDER BY ${sql.ORDEN_NO_RECIENTES};`, ['[]']).length, 30);
});

await prueba('repos/rutina.ts lo usa en las tres consultas y se lo pasa a armarRutina', () => {
  const repo = leer('src/data/repos/rutina.ts');
  assert.equal(repo.match(/ORDER BY \$\{ORDEN_NO_RECIENTES\}/g)?.length, 3);
  assert.equal(repo.match(/\.\.\.f\.args, recientesJson,/g)?.length, 3);
  assert.doesNotMatch(repo, /ORDER BY RANDOM\(\)/);
  assert.match(repo, /getAllAsync<\{ id: number \}>\(SQL_RECIENTES, paramsRecientes\(usuarioId, now\)\)/);
  assert.match(repo, /armarRutina\([^)]*, recientes\)/);
  assert.match(repo, /consultarCandidatas\(usuarioId, filter, now\)/);
});

console.log(`\ncheck:rutina-distinta ${total} pruebas ok`);
