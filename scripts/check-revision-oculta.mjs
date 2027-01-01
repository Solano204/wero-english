/**
 * check:revision-oculta — no phrase under review reaches a user, also when it is asked for by id (v25 review, 1 ene 2027).
 *
 * Every content query goes through buildFilter (revisar = 0) except getEntriesByIds, which «Se me atoran» uses for
 * the phrases the person already beat and Contracciones for its groups. It now leaves those under review out too.
 *
 *   npm run check:revision-oculta
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs } from './lib/importarTs.mjs';

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const db = await baseConMigraciones();
const obligatorias = consulta(db, 'PRAGMA table_info(entrada);').filter((c) => c.notnull && c.dflt_value === null && !c.pk);
function entrada(campos) {
  const fila = { ...Object.fromEntries(obligatorias.map((c) => [c.name, /INT|REAL/i.test(c.type) ? 0 : '[]'])), is_canonical: 1, revisar: 0, tipo: 'expresion', ...campos };
  const k = Object.keys(fila);
  db.run(`INSERT INTO entrada (${k.join(',')}) VALUES (${k.map(() => '?').join(',')});`, Object.values(fila));
}
entrada({ id: 1, phrase: 'Visible uno' });
entrada({ id: 2, phrase: 'En revisión', revisar: 1 });
entrada({ id: 3, phrase: 'Visible tres' });

globalThis.__db = {
  getAllAsync: async (q, p) => consulta(db, q, p),
  getFirstAsync: async (q, p) => consulta(db, q, p)[0] ?? null,
};
const { getEntriesByIds } = await importarTs('src/data/repos/frases.ts', {
  'src/data/cliente.ts': 'export const getDb = async () => globalThis.__db;',
});

await prueba('pedidas por id, las frases en revisión no llegan', async () => {
  const frases = await getEntriesByIds([3, 2, 1]);
  assert.deepEqual(frases.map((e) => e.id), [3, 1]);
});

await prueba('las demás llegan completas y en el orden pedido', async () => {
  const frases = await getEntriesByIds([1, 3]);
  assert.deepEqual(frases.map((e) => [e.id, e.phrase]), [[1, 'Visible uno'], [3, 'Visible tres']]);
  assert.deepEqual(await getEntriesByIds([]), []);
});

console.log(`\ncheck:revision-oculta ${total} pruebas ok`);
