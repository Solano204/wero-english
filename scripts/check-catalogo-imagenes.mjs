/**
 * check:catalogo-imagenes — phrases whose image is on the media server have it in the catalog (v25 review, 1 ene 2027).
 *
 * Thirteen phrases had `imagen: null` although img/<id>.webp exists on the server, so the app drew Wero's icon in
 * their place. The four that really have no file (all under review) stay without one.
 *
 *   npm run check:catalogo-imagenes
 */
import assert from 'node:assert/strict';
import { leer } from './lib/importarTs.mjs';

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const catalogo = JSON.parse(leer('assets/data/catalogo.json'));
const entradas = Array.isArray(catalogo) ? catalogo : catalogo.entries;
const porId = new Map(entradas.map((e) => [Number(e.id), e]));

/** Checked on the server (HEAD 200) on 1 ene 2027. */
const CON_IMAGEN = [103, 192, 472, 509, 1023, 1028, 1150, 1603, 1751, 1868, 2054, 2113, 2902];
/** No file on the server (HEAD 404); all four are under review. */
const SIN_ARCHIVO = [209, 404, 437, 1253];

prueba('las 13 frases con imagen en el servidor la tienen en el catálogo', () => {
  for (const id of CON_IMAGEN) assert.equal(porId.get(id)?.imagen, `img/${id}.webp`, `frase ${id}`);
});

prueba('las 4 sin archivo siguen sin imagen y en revisión', () => {
  for (const id of SIN_ARCHIVO) {
    assert.equal(porId.get(id)?.imagen ?? null, null, `frase ${id}`);
    assert.equal(porId.get(id)?.revisar, true, `frase ${id} ya no está en revisión`);
  }
});

prueba('ninguna frase fuera de revisión se queda sin imagen', () => {
  const sin = entradas.filter((e) => !e.imagen && !e.revisar).map((e) => e.id);
  assert.deepEqual(sin, []);
});

console.log(`\ncheck:catalogo-imagenes ${total} pruebas ok`);
