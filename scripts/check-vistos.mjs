/**
 * Lo que se guarda de «ya lo vi» y «cuánto hablé» (src/data/repos/vistosSql.ts), contra SQLite en memoria con las
 * migraciones reales:
 *
 *   npm run check:vistos
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { importarTs } from './lib/importarTs.mjs';

const require = createRequire(path.join(import.meta.dirname, '..', 'package.json'));
const SQL = await require('sql.js')();
const { MIGRATIONS } = await importarTs('src/data/esquema.ts');
const V = await importarTs('src/data/repos/vistosSql.ts');

const db = new SQL.Database();
db.run('PRAGMA foreign_keys = ON;');
for (const m of MIGRATIONS) db.exec(m.sql);
db.run("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (1, 'uno', '', '', 0), (2, 'dos', '', '', 0);");

function consulta(sql, params) {
  const st = db.prepare(sql);
  st.bind(params);
  const filas = [];
  while (st.step()) filas.push(st.getAsObject());
  st.free();
  return filas;
}
const ver = (u, modulo, item, en) => db.run(V.SQL_MARCAR_VISTO, [u, modulo, item, en]);
const vistos = (u, modulo) => consulta(V.SQL_LEER_VISTOS, [u, modulo]);

// Un tema visto dos veces cuenta una, y no se mezcla entre personas ni con los clips.
ver(1, 'gramatica', 'should', 10);
ver(1, 'gramatica', 'should', 20);
ver(1, 'clip', 'should', 5);
ver(2, 'gramatica', 'to-be', 30);
assert.deepEqual(vistos(1, 'gramatica'), [{ item_id: 'should', visto_en: 20 }]);
assert.deepEqual(vistos(2, 'gramatica'), [{ item_id: 'to-be', visto_en: 30 }]);

// El avance de un clip es la línea más lejana, aunque regrese a una anterior (y 10 va después de 9).
for (const [linea, en] of [[9, 1], [10, 2], [3, 3]]) ver(1, 'clip-linea', V.itemLinea('a#b', linea), en);
ver(1, 'clip-linea', V.itemLinea('c', 4), 9);
ver(1, 'clip', 'c', 9);
const avance = V.avanceDeClips(vistos(1, 'clip-linea'), vistos(1, 'clip'));
assert.deepEqual(avance.get('a#b'), { linea: 10, visto: false, vistoEn: 3 });
assert.deepEqual(avance.get('c'), { linea: 4, visto: true, vistoEn: 9 });

// Guardar la misma conversación otra vez la reemplaza; la suma respeta la fecha y a la persona.
const hablar = (u, inicio, seg, frases) => db.run(V.SQL_GUARDAR_HABLADO, [u, inicio, seg, frases]);
hablar(1, 1000, 30, 2);
hablar(1, 1000, 90, 5);
hablar(1, 2000, 60, 3);
hablar(1, 500, 999, 99);
hablar(2, 2000, 7, 1);
assert.deepEqual(consulta(V.SQL_SUMAR_HABLADO, [1, 1000]), [{ segundos: 150, frases: 8 }]);
assert.deepEqual(consulta(V.SQL_SUMAR_HABLADO, [1, 9999]), [{ segundos: 0, frases: 0 }]);

console.log('check:vistos ok · temas, avance de clips y tiempo hablado');
