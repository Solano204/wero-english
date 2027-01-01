/**
 * check:rutina-veredicto — once answered, the chosen and the right option stay in view (v25 review, 1 ene 2027).
 *
 * The explanation comes in under the options and squeezes their list: the chosen (red) and the right (green) one
 * were left cut off. All four options stay (check:estudio-marco asks for it); the list now scrolls by itself to the
 * two that matter and keeps room for both. If they are too far apart to fit, the right one wins.
 *
 *   npm run check:rutina-veredicto
 */
import assert from 'node:assert/strict';
import { importarTs, leer } from './lib/importarTs.mjs';

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const { vistaVeredicto } = await importarTs('src/features/estudio/logic/opcionesVisibles.ts');
const op = (y) => ({ y, alto: 60 });
const GAP = 8;

prueba('acierto: la lista guarda lugar para una opción y se desliza hasta la correcta', () => {
  const v = vistaVeredicto({ correcta: op(204), elegida: op(204), visible: 120, hueco: GAP });
  assert.deepEqual(v, { y: 204, altoMinimo: 60 });
});

prueba('fallo con las dos cerca: cabe la pareja y la lista arranca en la de arriba', () => {
  const v = vistaVeredicto({ correcta: op(68), elegida: op(0), visible: 200, hueco: GAP });
  assert.deepEqual(v, { y: 0, altoMinimo: 128 });
  const w = vistaVeredicto({ correcta: op(136), elegida: op(204), visible: 200, hueco: GAP });
  assert.deepEqual(w, { y: 136, altoMinimo: 128 });
});

prueba('fallo con las dos lejos (la 1 y la 4): gana la correcta', () => {
  const v = vistaVeredicto({ correcta: op(204), elegida: op(0), visible: 128, hueco: GAP });
  assert.equal(v.y, 204 + 60 - 128, 'la correcta no queda completa a la vista');
  assert.equal(v.altoMinimo, 128);
  const w = vistaVeredicto({ correcta: op(0), elegida: op(204), visible: 128, hueco: GAP });
  assert.equal(w.y, 0);
});

prueba('sin medidas todavía no se mueve nada', () => {
  assert.equal(vistaVeredicto({ correcta: undefined, elegida: op(0), visible: 120, hueco: GAP }), null);
});

prueba('la tarjeta usa la vista del veredicto al contestar, con las cuatro opciones en su lista', () => {
  const t = leer('src/features/estudio/components/StudyCardView.tsx');
  assert.match(t, /vistaVeredicto\(/, 'la tarjeta no calcula la vista del veredicto');
  assert.match(t, /listaRef\.current\?\.scrollTo\(\{ y: vista\.y/, 'la lista no se desliza sola');
  assert.match(t, /card\.options\.map\(/, 'la lista dejó de dibujar todas las opciones');
});

console.log(`\ncheck:rutina-veredicto ${total} pruebas ok`);
