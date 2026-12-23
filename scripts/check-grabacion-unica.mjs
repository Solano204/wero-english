/**
 * «Di la palabra» (pares mínimos) y Hablar guardan solo la última grabación del usuario:
 *
 *   npm run check:grabacion-unica
 *
 *  - reemplazarGrabacion deja un solo archivo en grabaciones/<usuario>/<modo>/, y si la nueva falla la anterior se queda
 *    (corre el código real contra un expo-file-system en memoria);
 *  - logHabla suelta la grabación de las filas viejas, para que ninguna apunte a un archivo borrado (sql.js, migraciones
 *    reales, el SQL tal cual está en partidas.ts);
 *  - Hablar igual, en su propia carpeta, y su guardarIntento suelta las grabaciones viejas;
 *  - los dos modos usan reemplazarGrabacion; la versión que acumulaba (guardarGrabacion) ya no existe.
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs, leer, requerir } from './lib/importarTs.mjs';

const ts = requerir('typescript');

const FS_FALSO = `
const g = globalThis.__fs;
const unir = (a, b) => a.replace(/\\/$/, '') + '/' + b;
export const Paths = { document: 'file:///doc' };
const ruta = (base, nombre) => (nombre === undefined ? String(base.uri ?? base) : unir(base.uri ?? base, nombre));
export class File {
  constructor(base, nombre) { this.uri = ruta(base, nombre); }
  get name() { return this.uri.slice(this.uri.lastIndexOf('/') + 1); }
  get exists() { return g.archivos.has(this.uri); }
  move(destino) { if (g.fallarMove) throw new Error('move'); g.archivos.delete(this.uri); g.archivos.add(destino.uri); }
  delete() { g.archivos.delete(this.uri); }
}
export class Directory {
  constructor(base, ...nombres) { this.uri = nombres.reduce((u, n) => unir(u, n), String(base.uri ?? base)); }
  get exists() { return g.carpetas.has(this.uri); }
  create() { for (let u = this.uri; u.length > 'file:///'.length; u = u.slice(0, u.lastIndexOf('/'))) g.carpetas.add(u); }
  delete() { for (const a of [...g.archivos]) if (a.startsWith(this.uri + '/')) g.archivos.delete(a); g.carpetas.delete(this.uri); }
  list() { return [...g.archivos].filter((a) => a.slice(0, a.lastIndexOf('/')) === this.uri).map((a) => new File(a)); }
}`;

const fuente = ts.transpileModule(leer('src/services/audio/grabaciones.ts'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const falso = `data:text/javascript;base64,${Buffer.from(FS_FALSO).toString('base64')}`;
globalThis.__fs = { archivos: new Set(), carpetas: new Set(), fallarMove: false };
const { reemplazarGrabacion, borrarGrabaciones } = await import(
  `data:text/javascript;base64,${Buffer.from(fuente.replace(/from ['"]expo-file-system['"]/, `from '${falso}'`)).toString('base64')}`
);

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const fs = globalThis.__fs;
const enCarpeta = (dir) => [...fs.archivos].filter((a) => a.startsWith(dir + '/')).sort();
const CARPETA = 'file:///doc/grabaciones/7/pares_minimos';

await prueba('cada intento deja solo la grabación nueva', () => {
  for (let i = 1; i <= 3; i++) {
    fs.archivos.add(`file:///cache/rec${i}.wav`);
    const uri = reemplazarGrabacion(7, 'pares_minimos', `file:///cache/rec${i}.wav`, 1000 + i);
    assert.equal(uri, `${CARPETA}/${1000 + i}.wav`);
    assert.deepEqual(enCarpeta(CARPETA), [uri], `intento ${i}: no se acumulan`);
    assert.ok(!fs.archivos.has(`file:///cache/rec${i}.wav`), 'el temporal se movió, no se copió');
  }
});

await prueba('si la nueva no se guarda, la anterior se queda', () => {
  const antes = enCarpeta(CARPETA);
  assert.equal(reemplazarGrabacion(7, 'pares_minimos', null, 2000), null);
  assert.equal(reemplazarGrabacion(7, 'pares_minimos', 'file:///cache/no-existe.wav', 2001), null);
  fs.archivos.add('file:///cache/rec9.wav');
  fs.fallarMove = true;
  assert.equal(reemplazarGrabacion(7, 'pares_minimos', 'file:///cache/rec9.wav', 2002), null);
  fs.fallarMove = false;
  assert.deepEqual(enCarpeta(CARPETA), antes);
});

await prueba('otro usuario no pierde la suya, y borrar los datos se lleva la carpeta', () => {
  fs.archivos.add('file:///cache/otro.wav');
  const suya = reemplazarGrabacion(8, 'pares_minimos', 'file:///cache/otro.wav', 3000);
  assert.equal(enCarpeta(CARPETA).length, 1);
  borrarGrabaciones(7);
  assert.deepEqual(enCarpeta('file:///doc/grabaciones/7'), []);
  assert.deepEqual(enCarpeta('file:///doc/grabaciones/8'), [suya]);
});

await prueba('logHabla deja con grabación solo la fila más nueva del usuario', async () => {
  const p = leer('src/data/repos/partidas.ts');
  const fn = p.slice(p.indexOf('export async function logHabla'), p.indexOf('\n}\n', p.indexOf('export async function logHabla')));
  const update = fn.match(/'(UPDATE habla_log SET grabacion = NULL[^']*)'/)?.[1];
  const insert = fn.match(/`(INSERT INTO habla_log[^`]*)`/)?.[1];
  assert.ok(update, 'logHabla suelta las grabaciones viejas');
  assert.ok(insert);
  assert.match(fn, /if \(grabacion\) \{\s*(?:\/\/[^\n]*\n\s*)?await db\.runAsync\('UPDATE/, 'solo cuando sí hay grabación nueva');
  const db = await baseConMigraciones();
  db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at, last_login) VALUES (901,'a','h','s',0,0),(902,'b','h','s',0,0);");
  const log = (u, grabacion) => {
    if (grabacion) db.run(update, [u]);
    db.run(insert, [u, 'par', 'ship', 'ship', 1, Date.now(), '[]', 'acierto', grabacion]);
  };
  log(902, 'file:///b/1.wav');
  log(901, 'file:///a/1.wav');
  log(901, 'file:///a/2.wav');
  log(901, null);
  assert.deepEqual(consulta(db, 'SELECT usuario_id u, grabacion g FROM habla_log ORDER BY id;'), [
    { u: 902, g: 'file:///b/1.wav' },
    { u: 901, g: null },
    { u: 901, g: 'file:///a/2.wav' },
    { u: 901, g: null },
  ]);
});

await prueba('Hablar tiene su propia grabación única, aparte de «Di la palabra»', () => {
  fs.archivos.add('file:///cache/h1.wav');
  fs.archivos.add('file:///cache/h2.wav');
  reemplazarGrabacion(8, 'hablar', 'file:///cache/h1.wav', 4001);
  const ultima = reemplazarGrabacion(8, 'hablar', 'file:///cache/h2.wav', 4002);
  assert.deepEqual(enCarpeta('file:///doc/grabaciones/8/hablar'), [ultima]);
  assert.equal(enCarpeta('file:///doc/grabaciones/8/pares_minimos').length, 1, 'la de «Di la palabra» se queda');
});

await prueba('guardarIntento de Hablar deja con grabación solo la fila más nueva', async () => {
  const sql = await importarTs('src/data/repos/hablarSql.ts');
  assert.ok(sql.SQL_SOLTAR_GRABACIONES, 'Hablar suelta las grabaciones viejas');
  const h = leer('src/data/repos/hablar.ts');
  assert.match(
    h,
    /withTransactionAsync\(async \(\) => \{\s*if \(intento\.grabacion\) await db\.runAsync\(SQL_SOLTAR_GRABACIONES, \[usuarioId\]\);\s*await db\.runAsync\(SQL_INSERTAR_INTENTO/,
    'dentro de la transacción, antes de insertar y solo con grabación nueva'
  );
  const db = await baseConMigraciones();
  const guardar = (u, grabacion, fecha) => {
    if (grabacion) db.run(sql.SQL_SOLTAR_GRABACIONES, [u]);
    db.run(sql.SQL_INSERTAR_INTENTO, sql.paramsInsertarIntento(u, { frase: 'Potna', oido: null, acerto: false, fecha, grabacion }));
  };
  guardar(2, 'file:///b/1.wav', 1);
  guardar(1, 'file:///a/1.wav', 2);
  guardar(1, 'file:///a/2.wav', 3);
  guardar(1, null, 4);
  assert.deepEqual(consulta(db, 'SELECT usuario_id u, grabacion g FROM intento_hablar ORDER BY id;'), [
    { u: 2, g: 'file:///b/1.wav' },
    { u: 1, g: null },
    { u: 1, g: 'file:///a/2.wav' },
    { u: 1, g: null },
  ]);
});

await prueba('los dos modos usan reemplazarGrabacion y ya no existe la versión que acumula', () => {
  const pares = leer('src/features/sonidos/hooks/useParesMinimos.ts');
  assert.match(pares, /logHabla\([^;]*reemplazarGrabacion\(user\.id, 'pares_minimos', oido\.grabacion\)\)/);
  assert.match(leer('src/features/hablar/screens/HablarScreen.tsx'), /reemplazarGrabacion\(user\.id, 'hablar', res\.grabacion, fecha\)/);
  assert.doesNotMatch(leer('src/services/audio/grabaciones.ts'), /export function guardarGrabacion/);
});

console.log(`\ncheck:grabacion-unica ${total} pruebas ok`);
