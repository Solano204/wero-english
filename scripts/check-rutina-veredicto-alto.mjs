/**
 * check:rutina-veredicto-alto — the right option stays in view also when the explanation is tall (v26 test, 1 ene 2027).
 *
 * Case 3 on the POCO: chosen option 1, right option 4, and an explanation with an extra note. The list worked out
 * where to scroll while it still had its full height; then the explanation came in, the list shrank, and the right
 * option was left hidden under it. The scroll is now worked out again every time the answered list changes height.
 *
 *   npm run check:rutina-veredicto-alto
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
const elegida = op(0);
const correcta = op(204);
const entera = (v, visible) => v.y <= correcta.y && correcta.y + correcta.alto <= v.y + Math.max(visible, v.altoMinimo);

prueba('caso 3: con la lista entera caben las dos; ya encogida por la explicación alta, gana la correcta', () => {
  const antes = vistaVeredicto({ correcta, elegida, visible: 400, hueco: GAP });
  assert.equal(antes.y, 0, 'con la lista entera no hace falta deslizar');
  const encogida = vistaVeredicto({ correcta, elegida, visible: 140, hueco: GAP });
  assert.ok(entera(encogida, 140), `la correcta no queda completa: ${JSON.stringify(encogida)}`);
  assert.equal(entera(antes, 140), false, 'quedarse con la vista de antes tapa la correcta: así falló en la v26');
});

prueba('la tarjeta vuelve a calcular la vista cada vez que la lista contestada cambia de alto', () => {
  const t = leer('src/features/estudio/components/StudyCardView.tsx');
  assert.match(t, /onLayout=\{\(e\) => setAltoLista\(e\.nativeEvent\.layout\.height\)\}/, 'el alto de la lista no es estado: cambiarlo no recalcula nada');
  assert.match(t, /useEffect\(\(\) => mostrarVeredicto\(\), \[locked, chosen, altoLista\]\)/, 'la vista no se recalcula cuando la lista cambia de alto');
  assert.match(t, /visible: altoLista,/, 'la vista no usa el alto actual de la lista');
});

console.log(`\ncheck:rutina-veredicto-alto ${total} pruebas ok`);
