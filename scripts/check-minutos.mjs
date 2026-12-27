/**
 * Los minutos de la conversación de voz (migración v16):
 *
 *   npm run check:minutos
 *
 *  - la tabla sale de las migraciones reales y el SQL de src/data/repos/minutosVozSql.ts corre contra SQLite en
 *    memoria (sql.js): guarda usados, disponibles y reinicio, descuenta sin pasar de lo disponible y no mezcla usuarios;
 *  - el dominio (src/domain/minutosVoz.ts): la prueba es UNA sola vez, el suscriptor recupera sus minutos al cambiar
 *    el mes (hora de la Ciudad de México);
 *  - los números salen de src/config/voz.ts con los valores acordados.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const ts = require('typescript');
const initSqlJs = require('sql.js');

const cache = new Map();
function resolver(spec, desde) {
  const base = spec.startsWith('@/') ? path.join(ROOT, 'src', spec.slice(2)) : path.resolve(path.dirname(desde), spec);
  for (const c of [`${base}.ts`, path.join(base, 'index.ts')]) if (fs.existsSync(c)) return c;
  throw new Error(`no se pudo resolver ${spec} desde ${path.relative(ROOT, desde)}`);
}
function cargar(archivo) {
  if (cache.has(archivo)) return cache.get(archivo);
  let js = ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/(from\s+|import\()\s*(["'])([^"']+)\2/g, (_, pre, q, spec) => {
    if (!spec.startsWith('.') && !spec.startsWith('@/')) {
      throw new Error(`${path.relative(ROOT, archivo)} importa el paquete ${spec}: no es un módulo puro`);
    }
    return `${pre}"${cargar(resolver(spec, archivo))}"`;
  });
  const url = `data:text/javascript;base64,${Buffer.from(js).toString('base64')}`;
  cache.set(archivo, url);
  return url;
}
const importar = (rel) => import(cargar(path.join(ROOT, rel)));

const { MIGRATIONS, SCHEMA_VERSION } = await importar('src/data/esquema.ts');
const sql = await importar('src/data/repos/minutosVozSql.ts');
const dom = await importar('src/domain/minutosVoz.ts');
const { VOZ } = await importar('src/config/voz.ts');

// 15 de diciembre de 2026, 12:00 en la Ciudad de México.
const DIC = Date.UTC(2026, 11, 15, 18);
const ENE = Date.UTC(2027, 0, 15, 18);

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const SQL = await initSqlJs();
function base() {
  const db = new SQL.Database();
  db.run('PRAGMA foreign_keys = ON;');
  for (const m of MIGRATIONS) db.exec(m.sql);
  db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (1, 'uno', '', '', 0), (2, 'dos', '', '', 0);");
  return db;
}
function consulta(db, texto, params) {
  const st = db.prepare(texto);
  st.bind(params);
  const out = [];
  while (st.step()) out.push(st.getAsObject());
  st.free();
  return out;
}
const leer = (db, u) => consulta(db, sql.SQL_LEER_MINUTOS, [u]).map(sql.saldoDeFila)[0] ?? null;
const guardar = (db, u, s, ahora = DIC) => db.run(sql.SQL_GUARDAR_MINUTOS, sql.paramsGuardarMinutos(u, s, ahora));
const descontar = (db, u, seg, ahora = DIC) => db.run(sql.SQL_DESCONTAR_MINUTOS, sql.paramsDescontar(u, seg, ahora));

await prueba('config: modelo, precio y minutos de los tres planes, prueba única y tope que se acordaron', () => {
  assert.equal(VOZ.modelo, 'gemini-live-1');
  assert.deepEqual(VOZ.planes.map((p) => [p.nombre, p.precioMxn, p.minutosMes]), [['Básico', 199, 120], ['Plus', 349, 210], ['Pro', 499, 300]]);
  assert.equal('precioMensualMxn' in VOZ, false, 'quedó el precio viejo de un solo plan');
  assert.equal(VOZ.minutosIncluidosMes, 120);
  assert.equal(VOZ.minutosPrueba, 5);
  assert.equal(VOZ.topePruebasUsd, 50);
});

await prueba('la migración v16 crea minutos_voz (usados, disponibles, reinicio) y está aplicada', () => {
  const crean = MIGRATIONS.filter((m) => /CREATE TABLE IF NOT EXISTS minutos_voz\b/.test(m.sql));
  assert.equal(crean.length, 1, 'una sola migración crea minutos_voz');
  assert.equal(crean[0].version, 16);
  assert.ok(SCHEMA_VERSION >= 16, 'la versión del esquema la incluye');
  const columnas = consulta(base(), 'PRAGMA table_info(minutos_voz);', []).map((c) => c.name);
  for (const c of ['usuario_id', 'plan', 'usados_seg', 'disponibles_seg', 'reinicio_en', 'actualizado_en']) {
    assert.ok(columnas.includes(c), `falta la columna ${c}`);
  }
});

await prueba('la base rechaza segundos negativos y planes que no existen', () => {
  const db = base();
  guardar(db, 1, dom.saldoInicial(VOZ));
  assert.throws(() => db.run('UPDATE minutos_voz SET usados_seg = -1 WHERE usuario_id = 1;'), /CHECK/);
  assert.throws(() => db.run('UPDATE minutos_voz SET disponibles_seg = -1 WHERE usuario_id = 1;'), /CHECK/);
  assert.throws(() => db.run("INSERT INTO minutos_voz (usuario_id, plan, actualizado_en) VALUES (2, 'gratis', 0);"), /CHECK/);
});

await prueba('guarda y lee el saldo tal cual; volver a guardar reemplaza (una fila por usuario)', () => {
  const db = base();
  guardar(db, 1, dom.saldoInicial(VOZ));
  const sus = { plan: 'suscrito', usadosSeg: 600, disponiblesSeg: 6600, reinicioEn: dom.proximoReinicio(DIC, VOZ) };
  guardar(db, 1, sus);
  assert.deepEqual(leer(db, 1), sus);
  assert.equal(consulta(db, 'SELECT COUNT(*) AS n FROM minutos_voz;', [])[0].n, 1);
});

await prueba('guarda cuántos minutos trae su plan, y al renovarse le tocan esos y no los del Básico', () => {
  const db = base();
  const pro = { plan: 'suscrito', usadosSeg: 0, disponiblesSeg: 60, reinicioEn: DIC, minutosMes: 300 };
  guardar(db, 1, pro);
  assert.deepEqual(leer(db, 1), pro);
  assert.equal(dom.saldoAlDia(pro, DIC, VOZ).disponiblesSeg, 300 * 60);
  assert.equal(dom.minutosDelPlan('suscrito', VOZ, 'palabra', 300), 300);
});

await prueba('descontar suma a usados y resta a disponibles, sin pasar de lo disponible ni bajar de cero', () => {
  const db = base();
  guardar(db, 1, dom.saldoInicial(VOZ));
  descontar(db, 1, 59.2);
  assert.deepEqual([leer(db, 1).usadosSeg, leer(db, 1).disponiblesSeg], [59.2, 240.8], 'se cobran los segundos reales, como el Worker');
  descontar(db, 1, 10_000);
  assert.deepEqual([leer(db, 1).usadosSeg, leer(db, 1).disponiblesSeg], [300, 0]);
  descontar(db, 1, -50);
  assert.deepEqual([leer(db, 1).usadosSeg, leer(db, 1).disponiblesSeg], [300, 0]);
});

await prueba('cuenta igual que el Worker: 28 tramos de 10.003 s son 280 s, no 308', () => {
  const db = base();
  guardar(db, 1, dom.saldoInicial(VOZ));
  for (let i = 0; i < 28; i++) descontar(db, 1, 10.003);
  const s = leer(db, 1);
  assert.ok(Math.abs(s.usadosSeg - 280.084) < 0.01, `la app descontó ${s.usadosSeg} s de 280.084`);
  assert.ok(Math.abs(s.disponiblesSeg - 19.916) < 0.01, 'le quitó tiempo de prueba a la persona');
});

await prueba('no mezcla usuarios y se borra con el usuario (cuelga de usuario_id)', () => {
  const db = base();
  guardar(db, 1, dom.saldoInicial(VOZ));
  guardar(db, 2, dom.saldoInicial(VOZ));
  descontar(db, 1, 120);
  assert.equal(leer(db, 2).disponiblesSeg, 300);
  db.run('DELETE FROM usuario WHERE id = 1;');
  assert.equal(leer(db, 1), null);
  assert.ok(consulta(db, 'PRAGMA table_info(minutos_voz);', []).some((c) => c.name === 'usuario_id'), 'borrado.ts la encuentra por usuario_id');
});

await prueba('la prueba gratis es UNA sola vez: 5 minutos y no se renueva al cambiar el mes', () => {
  const inicial = dom.saldoInicial(VOZ);
  assert.deepEqual(inicial, { plan: 'prueba', usadosSeg: 0, disponiblesSeg: 300, reinicioEn: null });
  const gastada = { ...inicial, usadosSeg: 300, disponiblesSeg: 0 };
  assert.equal(dom.saldoAlDia(gastada, ENE, VOZ), gastada);
  assert.equal(dom.sinMinutos(dom.saldoAlDia(gastada, ENE + 400 * 86_400_000, VOZ)), true);
});

await prueba('el suscriptor recupera sus 120 minutos cuando pasa la fecha de reinicio, no antes', () => {
  const s = { plan: 'suscrito', usadosSeg: 7200, disponiblesSeg: 0, reinicioEn: dom.proximoReinicio(DIC, VOZ) };
  assert.equal(dom.saldoAlDia(s, DIC, VOZ), s);
  assert.equal(dom.saldoAlDia(s, s.reinicioEn - 1, VOZ), s, 'un milisegundo antes todavía no');
  assert.equal(dom.saldoAlDia(s, s.reinicioEn, VOZ).disponiblesSeg, 7200, 'en el instante del reinicio, sí');
  const nuevo = dom.saldoAlDia(s, ENE, VOZ);
  assert.deepEqual(nuevo, { plan: 'suscrito', usadosSeg: 0, disponiblesSeg: 7200, reinicioEn: dom.proximoReinicio(ENE, VOZ) });
});

await prueba('el reinicio es el día 1 a las 00:00 de la Ciudad de México', () => {
  assert.equal(dom.proximoReinicio(DIC, VOZ), Date.UTC(2027, 0, 1, 6));
  assert.equal(dom.proximoReinicio(Date.UTC(2027, 0, 1, 5, 59), VOZ), Date.UTC(2027, 0, 1, 6));
  assert.equal(dom.proximoReinicio(Date.UTC(2027, 0, 1, 6), VOZ), Date.UTC(2027, 1, 1, 6));
});

await prueba('minutos que quedan, sin minutos y aviso de pocos', () => {
  const s = (seg) => ({ plan: 'prueba', usadosSeg: 0, disponiblesSeg: seg, reinicioEn: null });
  assert.equal(dom.minutosRestantes(s(299)), 4);
  assert.equal(dom.sinMinutos(s(0)), true);
  assert.equal(dom.pocosMinutos(s(VOZ.avisoPocosSeg - 1), VOZ), true);
  assert.equal(dom.pocosMinutos(s(VOZ.avisoPocosSeg), VOZ), false);
  assert.equal(dom.pocosMinutos(s(0), VOZ), false);
});

console.log(`\ncheck:minutos ${total} pruebas ok`);
