/**
 * El rescate del invitado heredado (src/data/repos/rescateInvitado.ts), corrido de verdad: SQLite (sql.js) con las
 * migraciones reales. Solo mira cómo queda la base, nunca cómo están escritas las consultas.
 *
 *   npm run check:rescate
 *
 *  - un invitado sin google_sub se rescata; uno que ya lo tiene es de otra cuenta y no se toca nunca;
 *  - se mueven las filas de TODAS las tablas con usuario_id, también de una que el esquema todavía no tiene;
 *  - si falla cualquiera de las escrituras, la base queda como estaba;
 *  - con 0 invitados, con más de 1 o con el rescate ya hecho no se mueve nada;
 *  - initProgress después del rescate no pisa la racha rescatada.
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs } from './lib/importarTs.mjs';

const g = (globalThis.__rescate = { db: null, escrituras: 0, fallaEn: 0 });
g.todas = (sql, p = []) => consulta(g.db, sql, p);
g.escribir = (sql, p) => {
  if (++g.escrituras === g.fallaEn) throw new Error('falla simulada');
  if (p) g.db.run(sql, p);
  else g.db.exec(sql);
  return { changes: g.db.getRowsModified(), lastInsertRowId: 0 };
};
g.transaccion = async (fn) => {
  g.db.run('BEGIN');
  try {
    await fn();
    g.db.run('COMMIT');
  } catch (e) {
    g.db.run('ROLLBACK');
    throw e;
  }
};
const REEMPLAZOS = {
  'src/data/cliente.ts': `const g = globalThis.__rescate; const db = {
    getAllAsync: async (q, p) => g.todas(q, p), getFirstAsync: async (q, p) => g.todas(q, p)[0] ?? null,
    runAsync: async (q, p = []) => g.escribir(q, p), execAsync: async (q) => { g.escribir(q); },
    withTransactionAsync: g.transaccion, withExclusiveTransactionAsync: (f) => g.transaccion(() => f(db)) };
    export const getDb = async () => db;`,
};
const { rescatarInvitadoSiAplica } = await importarTs('src/data/repos/rescateInvitado.ts', REEMPLAZOS);
const { initProgress } = await importarTs('src/data/repos/progreso.ts', REEMPLAZOS);

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const NUEVO = 99;
const FUTURA = 'tabla_que_aun_no_existe';
const tablas = () => g.todas("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map((t) => t.name);
const columnas = (t) => g.todas(`PRAGMA table_info("${t}")`);
const conUsuario = () => tablas().filter((t) => columnas(t).some((c) => c.name === 'usuario_id'));
const filasDe = (t, id) => g.todas(`SELECT * FROM "${t}" WHERE usuario_id = ?`, [id]);
const foto = (menos = []) => JSON.stringify(tablas().filter((t) => !menos.includes(t)).map((t) => [t, g.todas(`SELECT * FROM "${t}"`)]));
/** Todo menos app_meta, donde el rescate anota que ya corrió. */
const datos = () => foto(['app_meta']);

/** Una fila de `id` en cada tabla con usuario_id, con cualquier valor que la tabla acepte. */
function llenar(id) {
  for (const t of conUsuario()) {
    const cols = columnas(t).filter((c) => c.name !== 'usuario_id' && !(c.pk && c.name === 'id'));
    const valor = (c) => (/INT|REAL/i.test(c.type) ? id * 10 : `v${id}`);
    const nombres = ['usuario_id', ...cols.map((c) => c.name)];
    g.db.run(`INSERT INTO "${t}" (${nombres.join(', ')}) VALUES (${nombres.map(() => '?').join(', ')})`, [id, ...cols.map(valor)]);
  }
}

/** Usuarios { id: [username, google_sub] } con datos en todas las tablas, y la cuenta de Google recién creada, vacía. */
async function preparar(usuarios) {
  g.db = await baseConMigraciones();
  // El relleno no son datos de verdad: apunta a frases que no existen (se siembra sin llaves foráneas y luego se prenden,
  // como en la app) y no cumple los CHECK de cada columna.
  g.db.exec(`PRAGMA ignore_check_constraints = ON; PRAGMA foreign_keys = OFF; DELETE FROM usuario; CREATE TABLE ${FUTURA} (usuario_id INTEGER NOT NULL, dato TEXT, PRIMARY KEY (usuario_id, dato));`);
  for (const [id, [nombre, sub]] of Object.entries({ ...usuarios, [NUEVO]: ['google:nueva', 'nueva'] })) {
    g.db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, google_sub, created_at) VALUES (?, ?, '', '', ?, 0)", [Number(id), nombre, sub]);
    if (Number(id) !== NUEVO) llenar(Number(id));
  }
  g.db.exec('PRAGMA foreign_keys = ON;');
  Object.assign(g, { escrituras: 0, fallaEn: 0 });
}
const existe = (id) => g.todas('SELECT 1 FROM usuario WHERE id = ?', [id]).length === 1;
const sinId = (filas) => JSON.stringify(filas.map((f) => ({ ...f, usuario_id: null })));

await prueba('un invitado sin Google: TODAS sus filas pasan completas a la cuenta nueva, también en una tabla futura', async () => {
  await preparar({ 1: ['invitado_a', null] });
  const lista = conUsuario();
  assert.ok(lista.length >= 15 && lista.includes(FUTURA) && lista.includes('tarjeta'), `tablas con usuario_id: ${lista}`);
  const antes = Object.fromEntries(lista.map((t) => [t, sinId(filasDe(t, 1))]));
  assert.equal(await rescatarInvitadoSiAplica(NUEVO), true);
  for (const t of lista) {
    assert.equal(filasDe(t, 1).length, 0, `${t}: quedó algo del invitado`);
    assert.equal(filasDe(t, NUEVO).length, 1, `${t}: no llegó a la cuenta nueva`);
    assert.equal(sinId(filasDe(t, NUEVO)), antes[t], `${t}: llegó cambiado`);
  }
  assert.equal(existe(1), false, 'el invitado sigue en usuario');
  assert.equal(existe(NUEVO), true);
});

await prueba('un invitado_ que ya tiene google_sub no se rescata nunca: es de otra cuenta', async () => {
  await preparar({ 1: ['invitado_a', '111'] });
  const antes = datos();
  assert.equal(await rescatarInvitadoSiAplica(NUEVO), false);
  assert.equal(datos(), antes);
});

await prueba('uno vinculado y uno suelto: se rescata el suelto y el vinculado queda intacto', async () => {
  for (const [vinculado, suelto] of [[1, 2], [2, 1]]) {
    await preparar({ [vinculado]: ['invitado_v', '111'], [suelto]: ['invitado_s', null] });
    const delVinculado = () => JSON.stringify(conUsuario().map((t) => filasDe(t, vinculado)));
    const antes = delVinculado();
    assert.equal(await rescatarInvitadoSiAplica(NUEVO), true);
    assert.equal(delVinculado(), antes);
    assert.deepEqual([existe(vinculado), existe(suelto)], [true, false]);
    assert.equal(filasDe('progreso', NUEVO)[0].racha, suelto * 10);
  }
});

await prueba('sin invitados, con dos sueltos o con otra clase de cuenta no se mueve nada', async () => {
  for (const usuarios of [{}, { 1: ['invitado_a', null], 2: ['invitado_b', null] }, { 1: ['javier', null] }, { 1: ['invitadoX', null] }]) {
    await preparar(usuarios);
    const antes = datos();
    assert.equal(await rescatarInvitadoSiAplica(NUEVO), false);
    assert.equal(datos(), antes, JSON.stringify(usuarios));
  }
});

await prueba('la cuenta nueva no se rescata a sí misma aunque se llame invitado_', async () => {
  await preparar({});
  g.db.run("UPDATE usuario SET username = 'invitado_yo', google_sub = NULL WHERE id = ?", [NUEVO]);
  const antes = datos();
  assert.equal(await rescatarInvitadoSiAplica(NUEVO), false);
  assert.equal(datos(), antes);
});

await prueba('corre una sola vez: un invitado que aparezca después ya no se toca', async () => {
  for (const primero of [{ 1: ['invitado_a', null] }, {}]) {
    await preparar(primero);
    await rescatarInvitadoSiAplica(NUEVO);
    g.db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (5, 'invitado_tarde', '', '', 0)");
    const antes = foto();
    assert.equal(await rescatarInvitadoSiAplica(NUEVO), false);
    assert.equal(foto(), antes);
  }
});

await prueba('si falla cualquiera de las escrituras, la base queda como estaba y el siguiente intento sí rescata', async () => {
  await preparar({ 1: ['invitado_a', null] });
  await rescatarInvitadoSiAplica(NUEVO);
  const escrituras = g.escrituras;
  assert.ok(escrituras >= 1);
  for (let n = 1; n <= escrituras; n++) {
    await preparar({ 1: ['invitado_a', null] });
    const antes = foto();
    g.fallaEn = n;
    await assert.rejects(() => rescatarInvitadoSiAplica(NUEVO), /falla simulada/, `escritura ${n}`);
    assert.equal(foto(), antes, `la falla en la escritura ${n} de ${escrituras} dejó la base a medias`);
    g.fallaEn = 0;
    assert.equal(await rescatarInvitadoSiAplica(NUEVO), true, `tras la falla ${n} ya no se rescata`);
  }
});

await prueba('initProgress después del rescate no pisa la racha rescatada; sin rescate, empieza en cero', async () => {
  const rachas = () => filasDe('progreso', NUEVO).map((p) => [p.racha, p.racha_max]);
  await preparar({ 1: ['invitado_a', null] });
  await rescatarInvitadoSiAplica(NUEVO);
  await initProgress(NUEVO);
  assert.deepEqual(rachas(), [[10, 10]]);
  await preparar({});
  await rescatarInvitadoSiAplica(NUEVO);
  await initProgress(NUEVO);
  assert.deepEqual(rachas(), [[0, 0]]);
});

console.log(`\ncheck:rescate ${total} pruebas ok`);
