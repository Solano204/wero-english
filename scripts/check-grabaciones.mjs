/**
 * La grabación de cada intento de «Di la palabra» (pares mínimos) y de Hablar (migración v18):
 *
 *   npm run check:grabaciones
 *
 *  - habla_log e intento_hablar tienen la columna grabacion y el SQL de Hablar la guarda (sql.js, migraciones reales);
 *  - el reconocedor graba solo cuando se pide (`grabar` → recordingOptions.persist) y entrega el archivo de `audioend`;
 *  - los dos modos piden grabar, mueven el archivo a su carpeta y lo ligan al intento;
 *  - «Borrar mis datos» y borrar la cuenta se llevan la carpeta del usuario;
 *  - el aviso de privacidad ya no dice que no se graba, y su versión subió (se vuelve a pedir el consentimiento).
 */
import assert from 'node:assert/strict';
import { baseConMigraciones, consulta, importarTs, leer } from './lib/importarTs.mjs';

const { MIGRATIONS } = await importarTs('src/data/esquema.ts');
const hablar = await importarTs('src/data/repos/hablarSql.ts');

let total = 0;
async function prueba(nombre, fn) {
  await fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

await prueba('v18 agrega grabacion a habla_log y a intento_hablar, y Hablar la guarda', async () => {
  const v18 = MIGRATIONS.find((m) => m.version === 18);
  assert.ok(v18, 'existe la migración 18');
  const db = await baseConMigraciones();
  const columnas = (t) => consulta(db, `PRAGMA table_info(${t});`).map((c) => c.name);
  assert.ok(columnas('habla_log').includes('grabacion'));
  assert.ok(columnas('intento_hablar').includes('grabacion'));
  const uri = 'file:///data/grabaciones/1/1700000000000.wav';
  db.run(hablar.SQL_INSERTAR_INTENTO, hablar.paramsInsertarIntento(1, { frase: 'Potna', oido: 'potna', acerto: true, fecha: 1, grabacion: uri }));
  db.run(hablar.SQL_INSERTAR_INTENTO, hablar.paramsInsertarIntento(1, { frase: 'Potna', oido: null, acerto: false, fecha: 2 }));
  assert.deepEqual(consulta(db, 'SELECT grabacion FROM intento_hablar ORDER BY id;').map((f) => f.grabacion), [uri, null]);
});

await prueba('el reconocedor graba solo si se pide y entrega el archivo de audioend', () => {
  const v = leer('src/services/voz.ts');
  assert.match(v, /\.\.\.\(opts\.grabar \? \{ recordingOptions: \{ persist: true \} \} : null\)/);
  assert.match(v, /escuchar\('audioend'/);
  assert.match(v, /if \(typeof uri === 'string' && uri\) grabacion = uri;/);
  assert.match(v, /let audioTermino = !opts\.grabar;/, 'sin grabar no se espera ningún archivo');
});

await prueba('«Di la palabra» y Hablar piden grabar, guardan el archivo y lo ligan al intento', () => {
  const pares = leer('src/features/sonidos/hooks/useParesMinimos.ts');
  assert.match(pares, /escucharVoz\(\[round\.objetivo, round\.confusa\], \{ grabar: true \}\)/);
  // pares_minimos pasa a grabacion unica, ver check-grabacion-unica.mjs (antes: guardarGrabacion, una por intento).
  assert.match(pares, /logHabla\([^;]*reemplazarGrabacion\(user\.id, 'pares_minimos', oido\.grabacion\)\)/);
  assert.match(leer('src/shared/hooks/useEscucha.ts'), /candidatos,\s*grabar,/);
  assert.match(leer('src/data/repos/partidas.ts'), /veredicto, grabacion\)\s*VALUES \(\?,\?,\?,\?,\?,\?,\?,\?,\?\)/);
  const h = leer('src/features/hablar/screens/HablarScreen.tsx');
  assert.match(h, /grabar: true,/);
  // hablar pasa a grabacion unica, ver check-grabacion-unica.mjs (antes: guardarGrabacion, una por intento).
  assert.match(h, /const grabacion = user \? reemplazarGrabacion\(user\.id, 'hablar', res\.grabacion, fecha\) : null;/);
  assert.match(h, /const intento = \{ frase: actual\.phrase, oido: mejor, acerto, fecha, grabacion \};/);
});

await prueba('borrar los datos del usuario se lleva sus grabaciones', () => {
  const b = leer('src/services/cuenta/borrado.ts');
  const vaciar = b.slice(b.indexOf('async function vaciarUsuario'), b.indexOf('/** Tras un borrado'));
  assert.match(vaciar, /borrarGrabaciones\(usuarioId\);/);
  assert.match(leer('src/services/audio/grabaciones.ts'), /new Directory\(Paths\.document, 'grabaciones', String\(usuarioId\)\)/);
});

await prueba('el aviso de privacidad dice que se guardan y su versión subió', () => {
  const md = leer('docs/PRIVACIDAD.md');
  assert.doesNotMatch(md, /no la graba ni la guarda/);
  // Cable trampa a propósito: la frase está fija para que reescribir el aviso truene aquí y obligue a revisar
  // que siga describiendo cómo se guardan las grabaciones. No es fragilidad, es el punto.
  // Antes: "Wero guarda en tu teléfono la grabación de cada intento"; cambió con la grabación única (check-grabacion-unica.mjs).
  assert.match(
    md,
    /De cada ejercicio se conserva una sola: al guardarse la nueva se borra la anterior\./,
    'el aviso de privacidad tiene que describir el guardado de grabaciones (una sola por ejercicio); si cambiaste el texto a propósito, actualiza esta línea',
  );
  const { VERSION_AVISO } = Object.fromEntries([...leer('src/config/legal.ts').matchAll(/export const (VERSION_AVISO) = (\d+);/g)].map((m) => [m[1], Number(m[2])]));
  assert.ok(VERSION_AVISO >= 2);
  assert.doesNotMatch(leer('src/features/cuenta/legal/textos.ts'), /no la graba ni la guarda/, 'el texto de la app está regenerado');
});

console.log(`\ncheck:grabaciones ${total} pruebas ok`);
