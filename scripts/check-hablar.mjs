/**
 * El historial de Hablar (migración v15):
 *
 *   npm run check:hablar
 *
 *  - la tabla sale de las migraciones reales y el SQL de src/data/repos/hablarSql.ts corre contra SQLite en memoria
 *    (sql.js): guarda lo que se oyó, la frase, si acertó y la fecha, y se queda con los últimos 200 por usuario;
 *  - el chat (src/domain/hablar.ts): separadores Hoy/Ayer, la frase de Wero antes de cada respuesta y la pendiente
 *    al final;
 *  - la pantalla: lee y guarda en la base y dibuja la lista invertida (lo más nuevo abajo).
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

/**
 * La pantalla más todo lo de la feature hablar que importa (componentes incluidos), siguiendo imports: si algo se
 * mueve a un hijo, el check lo sigue viendo en vez de quedarse ciego.
 */
function pantallaConHijos(rel) {
  const feature = path.join(ROOT, 'src', 'features', 'hablar') + path.sep;
  const vistos = new Set();
  const pendientes = [path.join(ROOT, rel)];
  let texto = '';
  while (pendientes.length > 0) {
    const f = pendientes.shift();
    if (vistos.has(f)) continue;
    vistos.add(f);
    const src = fs.readFileSync(f, 'utf8');
    texto += `\n${src}`;
    for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const spec = m[1];
      const base = spec.startsWith('@/') ? path.join(ROOT, 'src', spec.slice(2)) : spec.startsWith('.') ? path.resolve(path.dirname(f), spec) : null;
      const destino = base && ['.tsx', '.ts'].map((e) => base + e).find((c) => fs.existsSync(c));
      if (destino && destino.startsWith(feature)) pendientes.push(destino);
    }
  }
  return texto;
}

const { MIGRATIONS, SCHEMA_VERSION } = await importar('src/data/esquema.ts');
const sql = await importar('src/data/repos/hablarSql.ts');
const { armarChat, etiquetaDia, oidoFinal, veredictoHablar } = await importar('src/domain/hablar.ts');

process.env.TZ = 'America/Mexico_City';
const AHORA = new Date(2026, 11, 21, 10, 0, 0).getTime();
const DIA = 86_400_000;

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
/** Lo mismo que guardarIntento en repos/hablar.ts: insertar y recortar, con el SQL y los parámetros de hablarSql.ts. */
function guardar(db, usuarioId, intento) {
  db.run(sql.SQL_INSERTAR_INTENTO, sql.paramsInsertarIntento(usuarioId, intento));
  db.run(sql.SQL_RECORTAR_INTENTOS, sql.paramsRecortar(usuarioId));
}
const listar = (db, usuarioId) => consulta(db, sql.SQL_LISTAR_INTENTOS, [usuarioId]).map(sql.intentoDeFila);

await prueba('la migración v15 crea intento_hablar con lo que se oyó, la frase, si acertó y la fecha, y está aplicada', () => {
  // Se busca la migración que crea la tabla, no la última: las versiones nuevas se agregan al final.
  const crean = MIGRATIONS.filter((m) => /CREATE TABLE IF NOT EXISTS intento_hablar\b/.test(m.sql));
  assert.equal(crean.length, 1, 'una sola migración crea intento_hablar');
  assert.equal(crean[0].version, 15);
  assert.ok(SCHEMA_VERSION >= crean[0].version, 'la versión del esquema la incluye');
  const db = base();
  const columnas = consulta(db, 'PRAGMA table_info(intento_hablar);', []).map((c) => c.name);
  for (const c of ['usuario_id', 'frase', 'oido', 'acerto', 'fecha']) assert.ok(columnas.includes(c), `falta la columna ${c}`);
});

await prueba('guarda y devuelve el intento tal cual, del más viejo al más nuevo', () => {
  const db = base();
  guardar(db, 1, { frase: 'Potna', oido: 'partner', acerto: false, fecha: AHORA - 1000 });
  guardar(db, 1, { frase: 'Potna', oido: 'potna', acerto: true, fecha: AHORA });
  guardar(db, 1, { frase: 'Standard', oido: null, acerto: false, fecha: AHORA + 1000 });
  const lista = listar(db, 1);
  assert.deepEqual(
    lista.map(({ frase, oido, acerto, fecha }) => ({ frase, oido, acerto, fecha })),
    [
      { frase: 'Potna', oido: 'partner', acerto: false, fecha: AHORA - 1000 },
      { frase: 'Potna', oido: 'potna', acerto: true, fecha: AHORA },
      { frase: 'Standard', oido: null, acerto: false, fecha: AHORA + 1000 },
    ]
  );
});

await prueba('se queda con los últimos 200 por usuario y borra los más viejos, sin tocar a los demás usuarios', () => {
  assert.equal(sql.MAX_INTENTOS_HABLAR, 200);
  const db = base();
  for (let i = 0; i < 5; i++) guardar(db, 2, { frase: `otra ${i}`, oido: 'x', acerto: true, fecha: AHORA });
  for (let i = 1; i <= 205; i++) guardar(db, 1, { frase: `frase ${i}`, oido: 'x', acerto: i % 2 === 0, fecha: AHORA + i });
  const lista = listar(db, 1);
  assert.equal(lista.length, 200);
  assert.equal(lista[0].frase, 'frase 6', 'se fueron los 5 más viejos');
  assert.equal(lista[199].frase, 'frase 205', 'el más nuevo queda al final');
  assert.equal(listar(db, 2).length, 5, 'el otro usuario conserva los suyos');
});

await prueba('al borrar el usuario se borran sus intentos (la tabla cuelga de usuario_id)', () => {
  const db = base();
  guardar(db, 1, { frase: 'a', oido: 'a', acerto: true, fecha: AHORA });
  db.run('DELETE FROM usuario WHERE id = 1;');
  assert.equal(listar(db, 1).length, 0);
});

const intento = (id, frase, acerto, fecha, oido = frase.toLowerCase()) => ({ id, frase, oido, acerto, fecha });

await prueba('el chat: Wero pregunta antes de cada respuesta, un separador por día y la frase se repite al cambiar de día', () => {
  const items = armarChat(
    [
      intento(1, 'Potna', false, AHORA - DIA, 'partner'),
      intento(2, 'Potna', true, AHORA - DIA + 60_000),
      intento(3, 'Potna', true, AHORA),
      intento(4, 'Standard', false, AHORA + 60_000, 'tender'),
    ],
    AHORA,
    null
  );
  assert.deepEqual(
    items.map((i) => (i.tipo === 'fecha' ? `[${i.etiqueta}]` : i.tipo === 'wero' ? `W:${i.frase}` : `U:${i.oido}:${i.acerto ? 'ok' : 'mal'}`)),
    ['[Ayer]', 'W:Potna', 'U:partner:mal', 'U:potna:ok', '[Hoy]', 'W:Potna', 'U:potna:ok', 'W:Standard', 'U:tender:mal']
  );
  const malo = items.find((i) => i.tipo === 'usuario' && !i.acerto);
  assert.equal(malo.frase, 'Potna', 'la respuesta lleva la frase que tocaba, para «Dijiste X, era Y»');
});

await prueba('la frase pendiente va al final, con «Hoy» si hoy no hay nada; no se repite si ya tiene respuesta', () => {
  const ayer = [intento(1, 'Potna', true, AHORA - DIA)];
  assert.deepEqual(
    armarChat(ayer, AHORA, 'Standard').slice(-2).map((i) => (i.tipo === 'fecha' ? i.etiqueta : `${i.frase}:${i.pendiente}`)),
    ['Hoy', 'Standard:true']
  );
  const hoy = [intento(1, 'Standard', false, AHORA)];
  assert.equal(armarChat(hoy, AHORA, 'Standard').filter((i) => i.tipo === 'wero').length, 1, 'ya se ve arriba de su respuesta');
  assert.deepEqual(armarChat([], AHORA, 'Potna').map((i) => i.tipo), ['fecha', 'wero']);
});

await prueba('etiquetas de día: Hoy, Ayer, fecha del año y fecha con año', () => {
  assert.equal(etiquetaDia(AHORA, AHORA), 'Hoy');
  assert.equal(etiquetaDia(AHORA - DIA, AHORA), 'Ayer');
  assert.equal(etiquetaDia(new Date(2026, 10, 3, 9).getTime(), AHORA), '3 de noviembre');
  assert.equal(etiquetaDia(new Date(2025, 11, 31, 9).getTime(), AHORA), '31 de diciembre de 2025');
});

await prueba('la pantalla lee y guarda el historial en la base y lo dibuja como chat invertido', () => {
  const p = pantallaConHijos('src/features/hablar/screens/HablarScreen.tsx');
  assert.match(p, /listarIntentos\(user\.id\)/, 'carga el historial guardado');
  assert.match(p, /guardarIntento\(user\.id, intento\)/, 'guarda cada intento');
  assert.match(p, /armarChat\(/, 'arma el chat con el dominio');
  assert.match(p, /<FlatList\s+inverted\b/, 'lista invertida: abre en lo más nuevo, abajo');
  assert.doesNotMatch(p, /useState<Turno\[\]>/, 'el historial ya no vive solo en memoria');
});


// Plan 02-ARREGLAR/2 (24 dec 2026): the partial text stayed on screen next to a different final result.
await prueba('al terminar de escuchar hay un solo texto: el final del reconocedor o, si no llegó, el último parcial', () => {
  assert.equal(oidoFinal([{ texto: 'are we there yet' }, { texto: 'are we there' }], 'are we there'), 'are we there yet');
  assert.equal(oidoFinal([], 'are we there'), 'are we there', 'sin resultado final se pierde lo que ya se había oído');
  assert.equal(oidoFinal([{ texto: '   ' }], ' are we there '), 'are we there');
  assert.equal(oidoFinal([], ''), null);
  assert.equal(oidoFinal([], '   '), null);
});

await prueba('la tarjeta del resultado dice una sola cosa: el título y el «Oí» salen del mismo intento', () => {
  assert.deepEqual(veredictoHablar({ oido: 'are we there yet', acerto: true }), { tono: 'claro', titulo: 'Sonó claro', detalle: 'Oí: «are we there yet»' });
  assert.deepEqual(veredictoHablar({ oido: 'are we bear yet', acerto: false }), { tono: 'otra', titulo: 'Inténtalo otra vez', detalle: 'Oí: «are we bear yet»' });
  const nada = veredictoHablar({ oido: null, acerto: false });
  assert.equal(nada.tono, 'no_oi');
  assert.equal(nada.titulo, 'No te oí');
  assert.equal(nada.detalle, null, '«No te oí» no puede ir junto a un «Oí: …»');
  // An attempt marked right but with nothing heard can never read as clear.
  assert.equal(veredictoHablar({ oido: null, acerto: true }).tono, 'no_oi');
  assert.equal(veredictoHablar({ oido: '', acerto: true }).tono, 'no_oi');
});

console.log(`\ncheck:hablar ${total} pruebas ok`);
