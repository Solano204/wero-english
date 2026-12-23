/**
 * Cada sesión de la rutina trae frases distintas. Corre el repos/rutina.ts real, con las migraciones y el catálogo
 * reales, en sql.js:
 *
 *   npm run check:rutina-sesiones
 *
 *  - dos sesiones seguidas del mismo usuario no comparten frases: el mismo día, otro día, dejándola a medias o
 *    después de semanas sin entrar;
 *  - dos usuarios no reciben el mismo conjunto;
 *  - respeta los niveles y el modo limpio, y la mezcla de 7 nuevas + 3 de repaso;
 *  - con las nuevas del nivel agotadas sigue con las vistas por dominar, sin salirse del nivel;
 *  - mirar Practicar no gasta frases, y quien arranca la sesión pide una rutina nueva con el filtro del usuario.
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs, leer } from './lib/importarTs.mjs';

const repo = await importarTs('src/data/repos/rutina.ts', {
  'src/data/cliente.ts':
    'export const getDb = async () => globalThis.__db; export const esTablaInexistente = (e) => /no such table/i.test(String(e));',
  'src/data/repos/lote.ts': 'export const correr = () => { throw new Error("no se usa"); };',
  'src/data/semilla/semillaAleatoria.ts': 'export const semillaDe = () => { throw new Error("no se usa"); };',
});
const { TOTAL_RUTINA, RUTINA_NO_DOMINADAS, RUTINA_REPASO, DIAS_SIN_REPETIR } = await importarTs('src/domain/rutina.ts');

const DIA = 86_400_000;
const HOY = new Date(2026, 11, 23, 12).getTime();
const TODO = { modoLimpio: false, niveles: [1, 2, 3] };
const FACIL = { modoLimpio: true, niveles: [1] };
const catalogo = JSON.parse(leer('assets/data/catalogo.json'));
const entradas = catalogo.entries ?? catalogo;
const porId = new Map(entradas.map((e) => [e.id, e]));

/** Base limpia con el catálogo; `soloIds` lo recorta. */
async function nuevaBase(soloIds) {
  const db = await baseConMigraciones();
  const columnas = consulta(db, 'PRAGMA table_info(entrada);').map((c) => c.name);
  const valor = (v) => (v === undefined ? null : typeof v === 'boolean' ? Number(v) : v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
  const usadas = columnas.filter((c) => c in entradas[0]);
  const ins = db.prepare(`INSERT INTO entrada (${usadas.join(',')}) VALUES (${usadas.map(() => '?').join(',')});`);
  db.run('BEGIN;');
  for (const e of entradas) if (!soloIds || soloIds.has(e.id)) ins.run(usadas.map((c) => valor(e[c])));
  db.run('COMMIT;');
  ins.free();
  globalThis.__db = {
    getAllAsync: async (q, p) => consulta(db, q, p),
    getFirstAsync: async (q, p) => consulta(db, q, p)[0] ?? null,
    runAsync: async (q, p) => db.run(q, p),
  };
  return db;
}
const primerasFaciles = (n) =>
  new Set(entradas.filter((e) => e.is_canonical && !e.revisar && e.tipo !== 'regla_fonetica' && e.nivel === 1 && !e.vulgaridad).slice(0, n).map((e) => e.id));
function contestar(db, usuario, ids, cuando, dominada = 0) {
  for (const id of ids) {
    db.run('INSERT OR REPLACE INTO tarjeta (usuario_id, entry_id, ultimo_repaso, dominada) VALUES (?, ?, ?, ?);', [usuario, id, cuando, dominada]);
  }
}
const ids = (r) => [...r.due, ...r.fresh].map((c) => c.entry.id);
const enComun = (a, b) => a.filter((id) => b.includes(id));
async function sesion(usuario, filtro, cuando) {
  const r = await repo.nuevaRutina(usuario, filtro, cuando);
  assert.equal(new Set(ids(r)).size, TOTAL_RUTINA, 'la sesión no trae 10 frases distintas');
  return r;
}

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

await prueba('sesiones seguidas sin nada en común: el mismo día (terminada o a medias) y al día siguiente', async () => {
  // 60 frases para 6 sesiones: repetir una sola deja a otra sesión sin sus 10 distintas.
  const db = await nuevaBase(primerasFaciles(60));
  const vistas = [];
  for (const [n, cuando] of [HOY, HOY + 1000, HOY + 2000, HOY + DIA, HOY + DIA + 1000, HOY + 2 * DIA].entries()) {
    const r = await sesion(1, FACIL, cuando);
    assert.deepEqual(enComun(ids(r), vistas), [], `la sesión ${n + 1} repite frases de una anterior`);
    vistas.push(...ids(r));
    contestar(db, 1, ids(r).slice(0, n % 2 ? 4 : 10), cuando);
    if (n % 2 === 0) await repo.marcarRutinaHecha(1, r.dia, cuando);
  }
});

await prueba('después de semanas sin entrar tampoco repite la última', async () => {
  // Catálogo de 20: sin excluir la última, repetir alguna es casi seguro.
  await nuevaBase(primerasFaciles(20));
  const a = ids(await sesion(1, FACIL, HOY));
  const b = ids(await sesion(1, FACIL, HOY + (DIAS_SIN_REPETIR + 20) * DIA));
  assert.deepEqual(enComun(a, b), []);
});

await prueba('dos usuarios reciben conjuntos distintos', async () => {
  await nuevaBase();
  const a = ids(await sesion(1, FACIL, HOY));
  const b = ids(await sesion(2, FACIL, HOY));
  assert.ok(enComun(a, b).length <= TOTAL_RUTINA / 2, `comparten ${enComun(a, b).length} de ${TOTAL_RUTINA}`);
});

await prueba('respeta niveles y modo limpio, con 7 nuevas y 3 de repaso', async () => {
  const db = await nuevaBase();
  contestar(db, 1, entradas.filter((e) => e.id % 3 === 0).map((e) => e.id), HOY - 30 * DIA);
  for (let i = 0; i < 5; i++) {
    const r = await sesion(1, FACIL, HOY + i * 1000);
    for (const id of ids(r)) assert.ok(porId.get(id).nivel === 1 && !porId.get(id).vulgaridad, `la ${id} no es del filtro`);
    assert.equal(r.fresh.length, RUTINA_NO_DOMINADAS);
    assert.equal(r.due.length, RUTINA_REPASO);
  }
  const niveles = new Set();
  for (let i = 0; i < 5; i++) for (const id of ids(await sesion(2, TODO, HOY + i * 1000))) niveles.add(porId.get(id).nivel);
  assert.ok(niveles.size > 1, 'con los tres niveles prendidos solo salió uno');
});

await prueba('nivel agotado: por dominar antes que dominadas, sin repetir la anterior ni salirse del nivel', async () => {
  const db = await nuevaBase();
  const nivel = entradas.filter((e) => e.nivel === 1).map((e) => e.id);
  const porDominar = nivel.filter((id) => id % 2 === 0);
  contestar(db, 1, nivel.filter((id) => id % 2 === 1), HOY - 30 * DIA, 1);
  contestar(db, 1, porDominar, HOY - 30 * DIA, 0);
  let anterior = [];
  for (let i = 0; i < 5; i++) {
    const s = ids(await sesion(1, FACIL, HOY + i * 1000));
    assert.deepEqual(enComun(s, anterior), []);
    assert.ok(s.every((id) => porId.get(id).nivel === 1));
    assert.ok(s.filter((id) => porDominar.includes(id)).length >= RUTINA_NO_DOMINADAS);
    anterior = s;
  }
});

await prueba('mirar el estado no crea ni gasta frases, y hacer otra no borra el «hecha» de hoy', async () => {
  const db = await nuevaBase();
  assert.deepEqual(await repo.getEstadoRutinaHoy(1, HOY), { hecha: false });
  assert.equal(consulta(db, 'SELECT COUNT(*) AS n FROM rutina_diaria;')[0].n, 0);
  const r = await sesion(1, FACIL, HOY);
  await repo.marcarRutinaHecha(1, r.dia, HOY);
  await sesion(1, FACIL, HOY + 1000);
  assert.deepEqual(await repo.getEstadoRutinaHoy(1, HOY), { hecha: true });
});

await prueba('la sesión de Estudio pide una rutina nueva, con el filtro del usuario sin abrir niveles', () => {
  assert.match(leer('src/features/estudio/hooks/useSessionStore.ts'), /if \(rutina\) \{\s*const r = await nuevaRutina\(usuarioId, filter\);/);
});

console.log(`\ncheck:rutina-sesiones ${total} pruebas ok`);
