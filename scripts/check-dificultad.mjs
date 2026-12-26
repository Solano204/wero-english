/**
 * Estudiar respeta la Dificultad de Ajustes y no esconde los repasos de un nivel apagado:
 *
 *   npm run check:dificultad
 *
 *  - con un nivel apagado, ni las vencidas ni las nuevas ni los conteos traen frases de ese nivel;
 *  - las vencidas apagadas se cuentan por nivel: prendidas + apagadas = todas, así que ninguna se pierde;
 *  - el texto las dice («23 repasos en Difícil (apagado)»), y Practicar y el final de Estudiar lo pintan;
 *  - «Estudiar este pack» arma la sesión solo con ese pack, y sin él la sesión no se limita a ninguno.
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs, leer } from './lib/importarTs.mjs';

const { filtroEstudio, textoApagados } = await importarTs('src/domain/cola.ts');
const cola = await importarTs('src/data/repos/cola.ts');
const tarjetas = await importarTs('src/data/repos/tarjetas.ts', {
  'src/data/cliente.ts': 'export const getDb = async () => globalThis.__db;',
  'src/data/semilla/semillaAleatoria.ts': 'export const semillaDe = async () => 7;',
});

const AHORA = new Date(2026, 11, 23, 12).getTime();
const AYER = AHORA - 2 * 86_400_000;
const POR_NIVEL = { 1: 5, 2: 4, 3: 23 };

const db = await baseConMigraciones();
// Columnas obligatorias de `entrada` sin valor por defecto: se llenan según su tipo.
const obligatorias = consulta(db, 'PRAGMA table_info(entrada);').filter((c) => c.notnull && c.dflt_value === null && !c.pk);
function entrada(campos) {
  const fila = { ...Object.fromEntries(obligatorias.map((c) => [c.name, /INT|REAL/i.test(c.type) ? 0 : '[]'])), is_canonical: 1, revisar: 0, tipo: 'expresion', ...campos };
  const k = Object.keys(fila);
  db.run(`INSERT INTO entrada (${k.join(',')}) VALUES (${k.map(() => '?').join(',')});`, Object.values(fila));
}
let id = 0;
for (const [nivel, n] of Object.entries(POR_NIVEL)) {
  for (let i = 0; i < n + 10; i++) {
    entrada({ id: ++id, nivel: Number(nivel), vulgaridad: i === 0 ? 2 : 0 });
    // Las primeras n de cada nivel están vencidas; las otras 10 son nuevas.
    if (i < n) db.run('INSERT INTO tarjeta (usuario_id, entry_id, ultimo_repaso, vence_en, intervalo) VALUES (1, ?, ?, ?, 1);', [id, AYER, AYER]);
  }
}
globalThis.__db = { getAllAsync: async (q, p) => consulta(db, q, p), getFirstAsync: async (q, p) => consulta(db, q, p)[0] ?? null };
const filas = (q) => consulta(db, q.sql, q.params);

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const SIN_DIFICIL = filtroEstudio({ modoLimpio: false, niveles: [1, 2], packs: ['uno'] });

await prueba('con Difícil apagado la sesión no trae ninguna difícil, ni vencida ni nueva', () => {
  const vencidas = filas(cola.consultaVencidas(1, SIN_DIFICIL, 500, AHORA));
  const nuevas = filas(cola.consultaNuevas(1, 7, SIN_DIFICIL, 500));
  assert.equal(vencidas.length, 9);
  assert.equal(nuevas.length, 20);
  assert.ok([...vencidas, ...nuevas].every((e) => e.nivel !== 3));
});

await prueba('los repasos apagados se cuentan: prendidos + apagados = todos', async () => {
  const cuenta = (niveles, modoLimpio = false) => tarjetas.countDue(1, filtroEstudio({ modoLimpio, niveles }), AHORA);
  const apagadas = (niveles, modoLimpio = false) => tarjetas.getVencidasApagadas(1, filtroEstudio({ modoLimpio, niveles }));
  assert.deepEqual(await apagadas([1, 2]), [{ nivel: 3, n: 23 }]);
  assert.deepEqual(await apagadas([1, 2, 3]), []);
  for (const niveles of [[1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]]) {
    for (const limpio of [false, true]) {
      const suma = (await apagadas(niveles, limpio)).reduce((s, a) => s + a.n, 0);
      assert.equal((await cuenta(niveles, limpio)) + suma, limpio ? 29 : 32, `niveles ${niveles}`);
    }
  }
});

await prueba('«Frases dominadas»: solo las que se pueden estudiar con los ajustes, y Vocabulario y Progreso leen la misma cuenta', () => {
  const regla = ++id;
  entrada({ id: regla, nivel: 1, vulgaridad: 0, tipo: 'regla_fonetica' });
  const cuenta = (niveles, modoLimpio) => filas(cola.consultaDominadas(1, { modoLimpio, niveles }))[0];
  assert.equal(cuenta([1, 2, 3], false).total, 62, 'la regla de pronunciación no cuenta');
  assert.equal(cuenta([1, 2, 3], true).total, 59, 'Modo limpio quita las fuertes');
  assert.equal(cuenta([1, 2], false).total, 29, 'un nivel apagado no cuenta');
  db.run('UPDATE tarjeta SET dominada = 1 WHERE entry_id = 2;');
  assert.equal(cuenta([1, 2, 3], true).dominadas, 1);
  db.run('UPDATE tarjeta SET dominada = 0 WHERE entry_id = 2;');
  db.run('DELETE FROM entrada WHERE id = ?;', [regla]);
  for (const f of ['progreso/hooks/useProgreso.ts', 'vocabulario/hooks/useExplorar.ts']) {
    assert.match(leer(`src/features/${f}`), /getDominadas\(user\.id, filter\(\)\)/, f);
  }
});

await prueba('el texto dice cuántos y en qué nivel', () => {
  assert.equal(textoApagados([{ nivel: 3, n: 23 }]), '23 repasos en Difícil (apagado)');
  assert.equal(textoApagados([{ nivel: 1, n: 1 }]), '1 repaso en Fácil (apagado)');
  assert.equal(textoApagados([{ nivel: 2, n: 4 }, { nivel: 3, n: 23 }]), '4 repasos en Media y 23 en Difícil (apagados)');
  assert.equal(textoApagados([]), null);
});

await prueba('Practicar y el final de Estudiar lo piden y lo pintan', () => {
  assert.match(leer('src/data/repos/resumenPracticar.ts'), /apagadas: parteVencidasApagadas\(usuarioId, filtro\)/);
  assert.match(leer('src/features/practicar/screens/PracticeScreen.tsx'), /<AvisoApagados apagados=\{apagadas\}/);
  assert.match(leer('src/features/estudio/hooks/useSessionStore.ts'), /getVencidasApagadas\(usuarioId, filtro\)/);
  assert.match(leer('src/features/estudio/screens/StudyScreen.tsx'), /apagadas=\{apagadas\}/);
  assert.match(leer('src/features/estudio/components/FinDelDia.tsx'), /<AvisoApagados apagados=\{apagadas\}/);
});

await prueba('«Estudiar este pack» trae solo ese pack, con la Dificultad de Ajustes', () => {
  const AJUSTES = { modoLimpio: false, niveles: [1, 2], packs: ['otro'] };
  db.run("UPDATE entrada SET pack_final = CASE WHEN id % 2 = 0 THEN 'uno' ELSE 'otro' END;");
  const traer = (filtro) => [...filas(cola.consultaVencidas(1, filtro, 500, AHORA)), ...filas(cola.consultaNuevas(1, 7, filtro, 500))];
  const delPack = traer(filtroEstudio(AJUSTES, 'uno'));
  assert.ok(delPack.length > 0 && delPack.every((e) => e.pack_final === 'uno' && e.nivel !== 3));
  assert.equal(new Set(traer(filtroEstudio(AJUSTES)).map((e) => e.pack_final)).size, 2);

  const store = leer('src/features/estudio/hooks/useSessionStore.ts');
  assert.match(store, /filtroEstudio\(filter, packId\)/);
  assert.match(store, /opciones\?\.packId\)/);
  const arranques = leer('src/features/estudio/hooks/useSesionEstudio.ts').match(/void start\([\s\S]*?\}\);/g);
  assert.equal(arranques.length, 2);
  for (const a of arranques) assert.match(a, /packId: params\?\.packId/);
  assert.match(leer('src/features/vocabulario/screens/PackDetailScreen.tsx'), /navigate\('Study', \{ packId: params\.packId \}\)/);
});

console.log(`\ncheck:dificultad ${total} pruebas ok`);
