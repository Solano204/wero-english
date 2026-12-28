/**
 * Los temas especializados fuera de la rutina diaria (28 dic 2026):
 *
 *   npm run check:especializados
 *
 *  - la clasificación viaja en catalogo.json y llega igual a catalogo.db;
 *  - quien ya tenía la app no pierde avance con la migración: las especializadas quedan en pausa y vuelven igual;
 *  - rutina, Estudiar, «Al azar», juegos, Shadowing y avisos solo traen vida diaria, salvo un pack pedido o el ajuste;
 *  - Vocabulario, buscador, Mi mazo y Se me atoran las siguen mostrando, y los conteos cuadran.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { importarTs, leer, ROOT } from './lib/importarTs.mjs';

const { entries } = JSON.parse(leer('assets/data/catalogo.json'));
const activas = entries.filter((e) => e.is_canonical && !e.revisar);
const tema = new Map(activas.filter((e) => e.especializado).map((e) => [e.id, e]));
const PACK = 'tech_servidores';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const { MIGRATIONS } = await importarTs('src/data/esquema.ts');
const AHORA = Date.now();
const DIA = 86_400_000;
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON;');
for (const m of MIGRATIONS.filter((x) => x.version < 22)) db.exec(m.sql);
db.exec("INSERT INTO usuario (id, username, pass_hash, pass_salt, created_at) VALUES (1, 'uno', '', '', 0);");
db.exec(`ATTACH DATABASE '${path.join(ROOT, 'assets/data/catalogo.db').replaceAll('\\', '/').replaceAll("'", "''")}' AS s;`);
{
  const viejas = db.prepare('PRAGMA s.table_info(entrada);').all().map((c) => c.name).filter((n) => n !== 'especializado').join(',');
  db.exec(`INSERT INTO entrada (${viejas}) SELECT ${viejas} FROM s.entrada;`);
}
const nuevaTarjeta = db.prepare(`INSERT INTO tarjeta (usuario_id, entry_id, repeticiones, intervalo, facilidad, vence_en, ultimo_repaso, fallos, aciertos, dominada, favorito)
  VALUES (1, ?, 4, 12, 2.3, ?, ?, 5, 9, 0, 1);`);
const delTema = (si) => [...tema.values()].filter((e) => (e.pack_final === PACK) === si).slice(0, 20).map((e) => e.id);
const conAvance = [...delTema(true), ...delTema(false)].concat(activas.filter((e) => !e.especializado && e.tipo !== 'regla_fonetica').slice(0, 5).map((e) => e.id));
for (const id of conAvance) nuevaTarjeta.run(id, AHORA - DIA, AHORA - 3 * DIA);
const avance = () => db.prepare('SELECT * FROM tarjeta ORDER BY entry_id;').all().map((f) => ({ ...f }));
const antes = avance();

globalThis.__db = {
  getFirstAsync: async (q, p = []) => db.prepare(q).get(...p) ?? null,
  getAllAsync: async (q, p = []) => db.prepare(q).all(...p),
  runAsync: async (q, p = []) => db.prepare(q).run(...p),
};
const STUBS = { 'src/data/cliente.ts': 'export const getDb = async () => globalThis.__db; export const esTablaInexistente = () => false;', 'src/data/semilla/semillaAleatoria.ts': 'export const semillaDe = async () => 7;' };
const { filtroEstudio } = await importarTs('src/domain/cola.ts');
const cola = await importarTs('src/data/repos/cola.ts');
const { consultaAzar } = await importarTs('src/data/repos/palabraAzarSql.ts');
const { SQL_ENTRADAS_SHADOWING } = await importarTs('src/data/repos/shadowingSql.ts');
const { nuevaRutina } = await importarTs('src/data/repos/rutina.ts', STUBS);
const { getRandomEntries, getRandomSpellable, searchEntries, getPackEntries } = await importarTs('src/data/repos/frases.ts', STUBS);
const { fraseSegura } = await importarTs('src/data/repos/notificaciones.ts', STUBS);
const correr = ({ sql, params }) => db.prepare(sql).all(...params);
const temas = (filas) => filas.filter((f) => tema.has(f.id)).map((f) => f.id);

const AJUSTES = { modoLimpio: false, niveles: [1, 2, 3], especializados: false, packsEstudiados: [] };
const CON_PACK = { ...AJUSTES, packsEstudiados: [PACK] };
const CON_TODO = { ...AJUSTES, especializados: true };
const vencidas = (f) => correr(cola.consultaVencidas(1, filtroEstudio(f), 10_000, AHORA));
const nuevas = (f) => correr(cola.consultaNuevas(1, 7, filtroEstudio(f), 10_000));

await prueba('la clasificación está en los datos: 189 activas, en temas conocidos, igual en catalogo.json y catalogo.db', () => {
  assert.equal(tema.size, 189);
  assert.deepEqual([...new Set([...tema.values()].map((e) => e.especializado))].sort(), ['Jerga de oficio', 'Leyes', 'Medicina técnica', 'Negocios técnicos', 'Política', 'Tecnología y programación']);
  const enDb = new Map(db.prepare('SELECT id, especializado FROM s.entrada WHERE especializado IS NOT NULL;').all().map((f) => [f.id, f.especializado]));
  assert.deepEqual(enDb, new Map(entries.filter((e) => e.especializado).map((e) => [e.id, e.especializado])));
});

await prueba('la migración y el catálogo nuevo no tocan ni una tarjeta', () => {
  const v22 = MIGRATIONS.find((m) => m.version === 22).sql;
  assert.doesNotMatch(v22, /\b(DELETE|UPDATE|DROP)\b/);
  db.exec(v22);
  for (const m of MIGRATIONS.filter((x) => x.version > 22)) db.exec(m.sql);
  assert.deepEqual(avance(), antes);
  db.exec('UPDATE entrada SET especializado = (SELECT especializado FROM s.entrada x WHERE x.id = entrada.id);');
  assert.deepEqual(avance(), antes);
});

await prueba('por defecto las que ya se habían empezado quedan en pausa; con su pack o con el ajuste vuelven con su avance', () => {
  assert.deepEqual(temas(vencidas(AJUSTES)), []);
  assert.equal(vencidas(AJUSTES).length, 5, 'las de vida diaria siguen');
  const delPack = temas(vencidas(CON_PACK));
  assert.ok(delPack.length > 0 && delPack.every((id) => tema.get(id).pack_final === PACK));
  assert.equal(vencidas(CON_TODO).length, conAvance.length);
  assert.ok(vencidas(CON_TODO).every((f) => f.repeticiones === 4 && f.intervalo === 12 && f.aciertos === 9));
  assert.equal(correr(cola.consultaContarVencidas(1, filtroEstudio(AJUSTES), AHORA))[0].n, 5, 'HOY cuenta lo mismo que se estudia');
  assert.deepEqual(avance(), antes);
});

await prueba('«Estudiar este pack» trae el pack completo aunque el ajuste esté apagado', () => {
  const f = filtroEstudio(AJUSTES, PACK);
  const ids = new Set([...correr(cola.consultaNuevas(1, 7, f, 10_000)), ...correr(cola.consultaVencidas(1, f, 10_000, AHORA))].map((x) => x.id));
  assert.deepEqual(ids, new Set(activas.filter((e) => e.pack_final === PACK && e.tipo !== 'regla_fonetica').map((e) => e.id)));
});

await prueba('la rutina, las nuevas, «Al azar», los juegos, Shadowing y el aviso con frase: ninguna especializada', async () => {
  assert.deepEqual(temas(nuevas(AJUSTES)), []);
  assert.ok(temas(nuevas(CON_TODO)).length > 100);
  for (let i = 0; i < 25; i++) {
    const r = await nuevaRutina(1, filtroEstudio(AJUSTES), AHORA + i * DIA);
    assert.ok(r.due.length + r.fresh.length > 0);
    assert.deepEqual(temas([...r.due, ...r.fresh].map((c) => c.entry)), []);
  }
  const frases = new Set([...tema.values()].map((e) => e.phrase));
  for (const e of activas) if (!e.especializado) frases.delete(e.phrase);
  for (let i = 0; i < 40; i++) {
    assert.ok(correr(consultaAzar(1)).every((f) => !frases.has(f.phrase)));
    assert.ok(!frases.has(await fraseSegura(1, 0)));
  }
  assert.deepEqual(temas(await getRandomEntries(AJUSTES, 10_000)), []);
  assert.deepEqual(temas(await getRandomSpellable(AJUSTES, 10_000)), []);
  assert.deepEqual(temas(db.prepare(SQL_ENTRADAS_SHADOWING).all()), []);
});

await prueba('Vocabulario, buscador, Mi mazo y Se me atoran las siguen mostrando, y los conteos cuadran', async () => {
  const una = tema.get(conAvance[0]);
  assert.ok((await searchEntries(una.phrase, AJUSTES)).some((e) => e.id === una.id));
  assert.equal((await getPackEntries(PACK, AJUSTES)).length, activas.filter((e) => e.pack_final === PACK).length);
  assert.equal(temas(correr(cola.consultaLista(1, 'mazo', AJUSTES, 10_000))).length, 40);
  assert.equal(temas(correr(cola.consultaAtoradas(1, AJUSTES, 3, 10_000))).length, 40);
  const [d] = correr(cola.consultaDominadas(1, AJUSTES));
  assert.equal(d.total, activas.filter((e) => e.tipo !== 'regla_fonetica').length, 'el total de Vocabulario y Progreso no baja');
  const enRutina = nuevas(AJUSTES).length + vencidas(AJUSTES).length;
  assert.equal(d.total, enRutina + [...tema.values()].filter((e) => e.tipo !== 'regla_fonetica').length, 'rutina + especializadas = total');
});

await prueba('los ajustes: apagado de fábrica, el filtro se rehace al cambiarlos y el pack pedido se guarda', () => {
  assert.match(leer('src/data/repos/ajustes.ts'), /especializados: false,\s*packsEstudiados: \[\],/);
  const store = leer('src/estado/useSettingsStore.ts');
  assert.match(store, /CLAVES_FILTRO[^=]*= \['modoLimpio', 'niveles', 'especializados', 'packsEstudiados'\]/);
  assert.match(leer('src/features/vocabulario/hooks/useDetallePack.ts'), /set\(user\.id, 'packsEstudiados', \[\.\.\.packsEstudiados, params\.packId\]\)/);
  assert.match(leer('src/features/ajustes/screens/SettingsScreen.tsx'), /label="Incluir temas especializados en mi rutina"/);
  assert.match(leer('src/features/estudio/hooks/useSessionStore.ts'), /nuevaRutina\(usuarioId, filtro\)/);
});

console.log(`\ncheck:especializados ${total} pruebas ok (${tema.size} especializadas, ${activas.length - tema.size} de vida diaria)`);
