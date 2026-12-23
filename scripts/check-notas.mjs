/**
 * Prueba las notas propias de los temas de gramática (src/data/repos/notas.ts):
 *
 *   node scripts/check-notas.mjs
 *
 *  - la migración v12 crea nota_tema con una fila por (usuario_id, tema_id);
 *  - la nota se guarda, se reemplaza y se lee por (usuario_id, tema_id), sin mezclar usuarios ni temas;
 *  - una nota vacía se borra; un tema sin nota (o sin la tabla, si la migración falló) devuelve vacío;
 *  - el borrado de cuenta se la lleva (vaciarTablasDelUsuario descubre la tabla sola por su usuario_id).
 *
 * Node 20 no trae SQLite: una base en memoria responde solo las sentencias de notas.ts y borrado.ts, y truena con
 * cualquier otra, así un cambio de SQL se nota aquí. Los módulos se transpilan en memoria con typescript.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..');
const leer = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function cargar(rel, deps = {}) {
  const { outputText } = ts.transpileModule(leer(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const modulo = { exports: {} };
  new Function('module', 'exports', 'require', outputText)(modulo, modulo.exports, (id) => {
    if (!(id in deps)) throw new Error(`${rel} importa ${id} y el check no lo simula`);
    return deps[id];
  });
  return modulo.exports;
}

let total = 0;
const prueba = async (nombre, fn) => {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
};

/* ---------- base en memoria ---------- */

const COLUMNAS = {
  usuario: ['id', 'username'],
  nota_tema: ['usuario_id', 'tema_id', 'texto', 'editada_en'],
  tarjeta: ['usuario_id', 'entry_id'],
  app_meta: ['clave', 'valor'],
};

function crearDb({ conNotas = true } = {}) {
  const tablas = new Map(Object.keys(COLUMNAS).filter((n) => conNotas || n !== 'nota_tema').map((n) => [n, []]));
  const tabla = (n) => {
    if (!tablas.has(n)) throw new Error(`no such table: ${n}`);
    return tablas.get(n);
  };
  const ejecutar = (crudo, p = []) => {
    const sql = crudo.replace(/\s+/g, ' ').trim();
    let m;
    if (sql === 'SELECT texto FROM nota_tema WHERE usuario_id = ? AND tema_id = ?;') {
      return tabla('nota_tema').filter((f) => f.usuario_id === p[0] && f.tema_id === p[1]).map(({ texto }) => ({ texto }));
    }
    if (sql === 'SELECT tema_id FROM nota_tema WHERE usuario_id = ?;') {
      return tabla('nota_tema').filter((f) => f.usuario_id === p[0]).map(({ tema_id }) => ({ tema_id }));
    }
    if (sql === 'DELETE FROM nota_tema WHERE usuario_id = ? AND tema_id = ?;') {
      tablas.set('nota_tema', tabla('nota_tema').filter((f) => !(f.usuario_id === p[0] && f.tema_id === p[1])));
      return 1;
    }
    if (
      sql ===
      'INSERT INTO nota_tema (usuario_id, tema_id, texto, editada_en) VALUES (?, ?, ?, ?) ON CONFLICT (usuario_id, tema_id) DO UPDATE SET texto = excluded.texto, editada_en = excluded.editada_en;'
    ) {
      const filas = tabla('nota_tema');
      const hay = filas.find((f) => f.usuario_id === p[0] && f.tema_id === p[1]);
      if (hay) Object.assign(hay, { texto: p[2], editada_en: p[3] });
      else filas.push({ usuario_id: p[0], tema_id: p[1], texto: p[2], editada_en: p[3] });
      return 1;
    }
    if (sql === "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%';") {
      return [...tablas.keys()].map((name) => ({ name }));
    }
    if ((m = sql.match(/^PRAGMA table_info\("(\w+)"\);$/))) return COLUMNAS[m[1]].map((name) => ({ name }));
    if ((m = sql.match(/^DELETE FROM "(\w+)" WHERE usuario_id = \?;$/))) {
      tablas.set(m[1], tabla(m[1]).filter((f) => f.usuario_id !== p[0]));
      return 1;
    }
    throw new Error(`SQL no simulado (¿cambió notas.ts o borrado.ts?): ${sql}`);
  };
  return {
    tablas,
    getAllAsync: async (s, p) => ejecutar(s, p),
    getFirstAsync: async (s, p) => ejecutar(s, p)[0] ?? null,
    runAsync: async (s, p) => ({ changes: ejecutar(s, p), lastInsertRowId: 0 }),
    withTransactionAsync: async (fn) => fn(),
  };
}

let db = crearDb();
const esTablaInexistente = (e) => /\bno such table\b/i.test(e instanceof Error ? e.message : String(e));
const cliente = { getDb: async () => db, esTablaInexistente };
const N = cargar('src/data/repos/notas.ts', { '@/data/cliente': cliente });
const B = cargar('src/data/repos/borrado.ts', { '@/data/cliente': cliente });
const { MIGRATIONS, SCHEMA_VERSION } = cargar('src/data/esquema.ts');

const YO = 7;
const OTRO = 8;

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

await prueba('se guarda y se lee por (usuario_id, tema_id), sin mezclar usuarios ni temas', async () => {
  db = crearDb();
  await N.guardarNota(YO, 'presente_simple', 'do/does en preguntas', 1000);
  await N.guardarNota(YO, 'pasado_simple', 'did + verbo base', 1000);
  await N.guardarNota(OTRO, 'presente_simple', 'la nota de otra persona', 1000);
  assert.equal(await N.leerNota(YO, 'presente_simple'), 'do/does en preguntas');
  assert.equal(await N.leerNota(YO, 'pasado_simple'), 'did + verbo base');
  assert.equal(await N.leerNota(OTRO, 'presente_simple'), 'la nota de otra persona');
  assert.equal(await N.leerNota(OTRO, 'pasado_simple'), '');
  assert.deepEqual([...(await N.temasConNota(YO))].sort(), ['pasado_simple', 'presente_simple']);
});

await prueba('volver a guardar reemplaza (una sola fila) y actualiza la fecha de edición', async () => {
  db = crearDb();
  await N.guardarNota(YO, 'presente_simple', 'primera versión', 1000);
  await N.guardarNota(YO, 'presente_simple', 'segunda versión\ncon salto de línea', 2000);
  const filas = db.tablas.get('nota_tema');
  assert.equal(filas.length, 1);
  assert.deepEqual(filas[0], { usuario_id: YO, tema_id: 'presente_simple', texto: 'segunda versión\ncon salto de línea', editada_en: 2000 });
  assert.equal(await N.leerNota(YO, 'presente_simple'), 'segunda versión\ncon salto de línea');
});

await prueba('una nota vacía (o solo espacios) se borra y el tema deja de marcarse', async () => {
  db = crearDb();
  await N.guardarNota(YO, 'presente_simple', 'algo', 1000);
  await N.guardarNota(YO, 'presente_simple', '   \n ', 2000);
  assert.equal(db.tablas.get('nota_tema').length, 0);
  assert.equal(await N.leerNota(YO, 'presente_simple'), '');
  assert.equal((await N.temasConNota(YO)).size, 0);
});

await prueba('un tema sin nota devuelve vacío; sin la tabla (migración fallida) también, sin reventar', async () => {
  db = crearDb();
  assert.equal(await N.leerNota(YO, 'no_existe'), '');
  assert.equal((await N.temasConNota(YO)).size, 0);
  db = crearDb({ conNotas: false });
  assert.equal(await N.leerNota(YO, 'presente_simple'), '');
  assert.equal((await N.temasConNota(YO)).size, 0);
});

await prueba('el borrado de cuenta se lleva las notas del usuario y deja las de los demás', async () => {
  db = crearDb();
  await N.guardarNota(YO, 'presente_simple', 'mía', 1000);
  await N.guardarNota(YO, 'futuro_will', 'mía también', 1000);
  await N.guardarNota(OTRO, 'presente_simple', 'de otra persona', 1000);
  await B.vaciarTablasDelUsuario(YO);
  assert.equal(await N.leerNota(YO, 'presente_simple'), '');
  assert.equal((await N.temasConNota(YO)).size, 0);
  assert.equal(await N.leerNota(OTRO, 'presente_simple'), 'de otra persona');
  // borrarCuenta y borrarMisDatos pasan por vaciarTablasDelUsuario.
  const servicio = leer('src/services/cuenta/borrado.ts');
  assert.match(servicio, /async function vaciarUsuario[\s\S]*?await vaciarTablasDelUsuario\(usuarioId\)/);
  assert.match(servicio, /export async function borrarCuenta[\s\S]*?await vaciarUsuario\(usuarioId\)/);
});

await prueba('la pantalla guarda sola tras 1 s y no tiene botón de guardar', () => {
  assert.match(leer('src/features/gramatica/hooks/useNotaTema.ts'), /RESPIRO_GUARDADO_MS = 1000;/);
  assert.doesNotMatch(leer('src/features/gramatica/components/MisNotas.tsx'), /label="Guardar"/);
  assert.match(leer('src/features/gramatica/screens/GramaticaTemaScreen.tsx'), /<MisNotas temaId=\{tema\.id\} \/>/);
});

console.log(`\ncheck:notas ${total} pruebas ok\n`);
