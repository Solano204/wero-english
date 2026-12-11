/**
 * Prueba el rescate del invitado heredado (src/data/repos/rescateInvitado.ts) contra el esquema real:
 *
 *   node scripts/check-rescate.mjs
 *
 *  - mueve las filas de TODAS las tablas con columna usuario_id, también de una tabla que el esquema todavía no
 *    tiene (así se ve que las descubre y no las saca de una lista escrita a mano);
 *  - initProgress después del rescate no pisa la racha rescatada;
 *  - con 0 invitados, con más de 1 o con la marca ya puesta no toca ninguna fila de datos.
 *
 * Node 20 no trae SQLite: las tablas salen de MIGRATIONS (src/data/esquema.ts) y una base en memoria responde solo
 * las sentencias que usan el rescate e initProgress, con las reglas de SQLite que importan aquí (OR IGNORE contra
 * PRIMARY KEY/UNIQUE, OR REPLACE, ON DELETE CASCADE, transacción que se deshace si algo falla). Cualquier
 * sentencia que no conozca truena: si el rescate cambia su SQL, este check lo dice en vez de pasar a ciegas.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** Transpila a CommonJS y resuelve sus imports con `deps` (lo que no esté ahí, vacío). */
function cargar(rel, deps = {}) {
  const { outputText } = ts.transpileModule(leer(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const modulo = { exports: {} };
  new Function('module', 'exports', 'require', outputText)(modulo, modulo.exports, (id) => deps[id] ?? {});
  return modulo.exports;
}

let total = 0;
const prueba = async (nombre, fn) => {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
};

/* ---------- el esquema, leído de las migraciones ---------- */

function partirNivelCero(cuerpo) {
  const partes = [];
  let nivel = 0;
  let actual = '';
  for (const ch of cuerpo) {
    if (ch === '(') nivel++;
    if (ch === ')') nivel--;
    if (ch === ',' && nivel === 0) {
      partes.push(actual.trim());
      actual = '';
    } else actual += ch;
  }
  if (actual.trim()) partes.push(actual.trim());
  return partes;
}

const columnasDe = (lista) => lista.split(',').map((c) => c.trim().split(/\s+/)[0]);

function leerEsquema(migraciones) {
  const tablas = new Map();
  for (const { sql } of migraciones) {
    const limpio = sql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--.*$/gm, '');
    for (const m of limpio.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)\s*\(([\s\S]*?)\);/g)) {
      const t = { columnas: [], defaults: {}, claves: [] };
      for (const parte of partirNivelCero(m[2])) {
        const pk = parte.match(/^PRIMARY KEY\s*\(([^)]*)\)/i);
        const uq = parte.match(/^UNIQUE\s*\(([^)]*)\)/i);
        if (pk) t.claves.push(columnasDe(pk[1]));
        else if (uq) t.claves.push(columnasDe(uq[1]));
        else if (/^(FOREIGN KEY|CHECK|CONSTRAINT)/i.test(parte)) continue;
        else {
          const nombre = parte.split(/\s+/)[0];
          t.columnas.push(nombre);
          if (/PRIMARY KEY/i.test(parte) || /\bUNIQUE\b/i.test(parte)) t.claves.push([nombre]);
          const d = parte.match(/DEFAULT\s+('?)([^'\s,]*)\1/i);
          if (d) t.defaults[nombre] = d[1] ? d[2] : Number(d[2]);
        }
      }
      tablas.set(m[1], t);
    }
    for (const m of limpio.matchAll(/ALTER TABLE (\w+) ADD COLUMN (\w+)/g)) tablas.get(m[1]).columnas.push(m[2]);
    for (const m of limpio.matchAll(/CREATE UNIQUE INDEX IF NOT EXISTS \w+ ON (\w+)\s*\(([^)]*)\)/g)) {
      tablas.get(m[1]).claves.push(columnasDe(m[2]));
    }
  }
  return tablas;
}

const { MIGRATIONS } = cargar('src/data/esquema.ts');
const ESQUEMA = leerEsquema(MIGRATIONS);
const CON_USUARIO = [...ESQUEMA].filter(([n, t]) => n !== 'usuario' && t.columnas.includes('usuario_id')).map(([n]) => n);

/* ---------- una base en memoria que entiende solo lo que se usa ---------- */

function crearDb() {
  const tablas = new Map();
  for (const [nombre, t] of ESQUEMA) tablas.set(nombre, { ...t, filas: [] });
  tablas.set('sqlite_sequence', { columnas: ['name', 'seq'], defaults: {}, claves: [], filas: [] });

  const tabla = (n) => {
    const t = tablas.get(n);
    if (!t) throw new Error(`no such table: ${n}`);
    return t;
  };
  const choca = (t, fila, ignorar) =>
    t.claves.some((cols) =>
      t.filas.some((otra) => otra !== ignorar && cols.every((c) => fila[c] != null && otra[c] === fila[c]))
    );
  const insertar = (n, valores, modo) => {
    const t = tabla(n);
    const fila = Object.fromEntries(t.columnas.map((c) => [c, t.defaults[c] ?? null]));
    Object.assign(fila, valores);
    if (choca(t, fila, null)) {
      if (modo === 'IGNORE') return 0;
      if (modo !== 'REPLACE') throw new Error(`UNIQUE constraint failed: ${n}`);
      t.filas = t.filas.filter((o) => !t.claves.some((cols) => cols.every((c) => o[c] === fila[c])));
    }
    t.filas.push(fila);
    return 1;
  };

  const ejecutar = (sqlCrudo, p = []) => {
    const sql = sqlCrudo.replace(/\s+/g, ' ').trim();
    let m;
    if (sql === 'SELECT valor FROM app_meta WHERE clave = ?;') {
      return tabla('app_meta').filas.filter((f) => f.clave === p[0]).map(({ valor }) => ({ valor }));
    }
    if (sql === "SELECT id FROM usuario WHERE substr(username, 1, 9) = 'invitado_' AND id != ?;") {
      return tabla('usuario').filas.filter((f) => String(f.username).slice(0, 9) === 'invitado_' && f.id !== p[0]).map(({ id }) => ({ id }));
    }
    if (sql === "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%';") {
      return [...tablas.keys()].filter((n) => !n.startsWith('sqlite_')).map((name) => ({ name }));
    }
    if ((m = sql.match(/^PRAGMA table_info\("(\w+)"\);$/))) return tabla(m[1]).columnas.map((name, cid) => ({ cid, name }));
    if ((m = sql.match(/^UPDATE OR IGNORE "(\w+)" SET usuario_id = \? WHERE usuario_id = \?;$/))) {
      const t = tabla(m[1]);
      let n = 0;
      for (const fila of t.filas.filter((f) => f.usuario_id === p[1])) {
        if (choca(t, { ...fila, usuario_id: p[0] }, fila)) continue;
        fila.usuario_id = p[0];
        n++;
      }
      return n;
    }
    if ((m = sql.match(/^DELETE FROM "(\w+)" WHERE usuario_id = \?;$/))) {
      const t = tabla(m[1]);
      const antes = t.filas.length;
      t.filas = t.filas.filter((f) => f.usuario_id !== p[0]);
      return antes - t.filas.length;
    }
    if (sql === 'DELETE FROM usuario WHERE id = ?;') {
      const t = tabla('usuario');
      t.filas = t.filas.filter((f) => f.id !== p[0]);
      // ON DELETE CASCADE (la app abre la base con foreign_keys = ON).
      for (const [n, o] of tablas) {
        if (n !== 'usuario' && o.columnas.includes('usuario_id')) o.filas = o.filas.filter((f) => f.usuario_id !== p[0]);
      }
      return 1;
    }
    if (sql === "INSERT OR REPLACE INTO app_meta (clave, valor) VALUES (?, '1');") {
      return insertar('app_meta', { clave: p[0], valor: '1' }, 'REPLACE');
    }
    if ((m = sql.match(/^INSERT OR IGNORE INTO (\w+) \(([^)]*)\) VALUES \(([?, ]*)\);$/))) {
      return insertar(m[1], Object.fromEntries(columnasDe(m[2]).map((c, i) => [c, p[i]])), 'IGNORE');
    }
    throw new Error(`SQL no simulado (¿cambió el rescate?): ${sql}`);
  };

  return {
    tablas,
    insertar: (n, v) => insertar(n, v, null),
    crearTabla: (n, columnas, claves = []) => tablas.set(n, { columnas, defaults: {}, claves, filas: [] }),
    foto: () => JSON.stringify([...tablas].map(([n, t]) => [n, t.filas])),
    getAllAsync: async (sql, p) => ejecutar(sql, p),
    getFirstAsync: async (sql, p) => ejecutar(sql, p)[0] ?? null,
    runAsync: async (sql, p) => ({ changes: ejecutar(sql, p), lastInsertRowId: 0 }),
    withTransactionAsync: async (fn) => {
      const respaldo = [...tablas].map(([n, t]) => [n, { ...t, filas: t.filas.map((f) => ({ ...f })) }]);
      try {
        await fn();
      } catch (e) {
        tablas.clear();
        for (const [n, t] of respaldo) tablas.set(n, t);
        throw e;
      }
    },
  };
}

let dbActual = null;
const deps = { '@/data/cliente': { getDb: async () => dbActual } };
const { rescatarInvitadoSiAplica } = cargar('src/data/repos/rescateInvitado.ts', deps);
const { initProgress } = cargar('src/data/repos/progreso.ts', deps);

const INVITADO = 1;
const NUEVO = 2;
const TABLA_FUTURA = 'tabla_que_aun_no_existe';
const DATOS = [...CON_USUARIO, TABLA_FUTURA];

function dbConUsuarios(nInvitados) {
  const db = crearDb();
  for (let i = 0; i < nInvitados; i++) db.insertar('usuario', { id: INVITADO + i * 10, username: `invitado_prueba${i}` });
  db.insertar('usuario', { id: NUEVO, username: 'google:prueba' });
  return db;
}

/** Invitados con una fila en cada tabla con usuario_id (más una tabla futura) y la cuenta de Google recién creada. */
function dbConInvitados(nInvitados = 1) {
  const db = dbConUsuarios(nInvitados);
  db.crearTabla(TABLA_FUTURA, ['usuario_id', 'dato'], [['usuario_id', 'dato']]);
  let k = 1;
  for (const n of DATOS) {
    const t = db.tablas.get(n);
    const fila = Object.fromEntries(t.columnas.map((c) => [c, t.defaults[c] ?? `v${k++}`]));
    if (t.columnas.includes('id')) fila.id = 1000 + k++;
    fila.usuario_id = INVITADO;
    if (n === 'progreso') Object.assign(fila, { racha: 7, racha_max: 9, ultimo_dia: '2026-12-08' });
    db.insertar(n, fila);
  }
  return db;
}

const filasDe = (db, n, usuario) => db.tablas.get(n).filas.filter((f) => f.usuario_id === usuario);
const marca = (db) => db.tablas.get('app_meta').filas.find((f) => f.clave === 'invitado_rescatado');
/** Todo menos app_meta, donde el rescate deja su marca para no repetirse. */
const datos = (db) => JSON.stringify([...db.tablas].filter(([n]) => n !== 'app_meta').map(([n, t]) => [n, t.filas]));

/* ---------- pruebas ---------- */

await prueba('el esquema tiene las tablas con usuario_id esperadas, incluidas las de v10 y v11', () => {
  assert.ok(CON_USUARIO.length >= 14, `solo ${CON_USUARIO.length}: ${CON_USUARIO}`);
  for (const n of ['tarjeta', 'progreso', 'ajuste', 'aventura_progreso', 'rutina_diaria']) assert.ok(CON_USUARIO.includes(n), n);
});

await prueba('el rescate no trae una lista de tablas: ninguna tabla de datos aparece por nombre', () => {
  const fuente = leer('src/data/repos/rescateInvitado.ts');
  assert.deepEqual(CON_USUARIO.filter((n) => new RegExp(`\\b${n}\\b`).test(fuente)), []);
  assert.match(fuente, /sqlite_master/);
  assert.match(fuente, /PRAGMA table_info/);
});

await prueba(`1 invitado: mueve las filas de las ${CON_USUARIO.length} tablas con usuario_id y de una tabla futura`, async () => {
  const db = (dbActual = dbConInvitados(1));
  assert.equal(await rescatarInvitadoSiAplica(NUEVO), true);
  for (const n of DATOS) {
    assert.equal(filasDe(db, n, INVITADO).length, 0, `${n}: quedó algo del invitado`);
    assert.equal(filasDe(db, n, NUEVO).length, 1, `${n}: no llegó a la cuenta nueva`);
  }
  assert.equal(db.tablas.get('usuario').filas.some((f) => f.id === INVITADO), false, 'el invitado sigue en usuario');
  assert.ok(db.tablas.get('usuario').filas.some((f) => f.id === NUEVO));
  assert.equal(marca(db)?.valor, '1');
});

await prueba('con la marca ya puesta no hace nada', async () => {
  const db = (dbActual = dbConInvitados(1));
  db.insertar('app_meta', { clave: 'invitado_rescatado', valor: '1' });
  const antes = db.foto();
  assert.equal(await rescatarInvitadoSiAplica(NUEVO), false);
  assert.equal(db.foto(), antes);
});

await prueba('initProgress después del rescate no pisa la racha rescatada', async () => {
  const db = (dbActual = dbConInvitados(1));
  await rescatarInvitadoSiAplica(NUEVO);
  await initProgress(NUEVO);
  const filas = filasDe(db, 'progreso', NUEVO);
  assert.equal(filas.length, 1);
  assert.deepEqual([filas[0].racha, filas[0].racha_max, filas[0].ultimo_dia], [7, 9, '2026-12-08']);
  // Sin nada que rescatar, initProgress sí crea la fila en cero.
  const vacia = (dbActual = dbConUsuarios(0));
  await initProgress(NUEVO);
  const [p] = filasDe(vacia, 'progreso', NUEVO);
  assert.deepEqual([p.racha, p.racha_max], [0, 0]);
});

await prueba('crearCuentaGoogle rescata antes de initProgress (al revés, la fila en cero ganaría)', () => {
  const auth = leer('src/services/cuenta/auth.ts');
  const cuerpo = auth.slice(auth.indexOf('export async function crearCuentaGoogle'));
  const rescate = cuerpo.indexOf('rescatarInvitadoSiAplica(');
  const init = cuerpo.indexOf('initProgress(');
  assert.ok(rescate > 0 && init > rescate, 'el orden en crearCuentaGoogle cambió');
});

await prueba('0 invitados: no toca ninguna fila de datos', async () => {
  const db = (dbActual = dbConUsuarios(0));
  db.insertar('progreso', { usuario_id: NUEVO, racha: 3 });
  const antes = datos(db);
  assert.equal(await rescatarInvitadoSiAplica(NUEVO), false);
  assert.equal(datos(db), antes);
});

await prueba('más de 1 invitado: no toca ninguna fila de datos', async () => {
  const db = (dbActual = dbConInvitados(2));
  const antes = datos(db);
  assert.equal(await rescatarInvitadoSiAplica(NUEVO), false);
  assert.equal(datos(db), antes);
  assert.equal(filasDe(db, 'progreso', INVITADO)[0].racha, 7);
});

await prueba('la cuenta nueva no cuenta como invitado aunque su nombre empiece igual', async () => {
  const db = (dbActual = crearDb());
  db.insertar('usuario', { id: NUEVO, username: 'invitado_yo' });
  const antes = datos(db);
  assert.equal(await rescatarInvitadoSiAplica(NUEVO), false);
  assert.equal(datos(db), antes);
});

await prueba('si algo falla a medias, la transacción deja todo como estaba', async () => {
  const db = (dbActual = dbConInvitados(1));
  const antes = db.foto();
  const correr = db.runAsync;
  let updates = 0;
  db.runAsync = async (sql, p) => {
    if (/^\s*UPDATE OR IGNORE/.test(sql) && ++updates === 3) throw new Error('falla simulada');
    return correr(sql, p);
  };
  await assert.rejects(() => rescatarInvitadoSiAplica(NUEVO), /falla simulada/);
  assert.equal(db.foto(), antes);
});

console.log(`\ncheck:rescate ${total} pruebas ok\n`);
