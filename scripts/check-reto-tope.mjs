/**
 * check:reto-tope — the weekly challenge shows the goal reached, never past it (v25 review, 1 ene 2027).
 *
 * With 64 right answers and a goal of 40 the counter said «64 de 40 aciertos». The counter stops at the goal.
 *
 *   npm run check:reto-tope
 */
import assert from 'node:assert/strict';
import { importarTs, leer } from './lib/importarTs.mjs';

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const { contadorReto } = await importarTs('src/features/practicar/logic/reto.ts');

prueba('el contador no pasa de la meta', () => {
  assert.equal(typeof contadorReto, 'function', 'no hay contador con tope');
  assert.equal(contadorReto(64, 40), 40);
  assert.equal(contadorReto(40, 40), 40);
  assert.equal(contadorReto(12, 40), 12);
  assert.equal(contadorReto(0, 40), 0);
});

prueba('la tarjeta del reto usa el contador con tope', () => {
  const tarjeta = leer('src/features/practicar/components/RetoSemana.tsx');
  assert.match(tarjeta, /<Marcador valor=\{visto \? contadorReto\(llevas, meta\) : 0\}/, 'el marcador muestra lo que llevas sin tope');
  assert.match(tarjeta, /accessibilityLabel=\{`\$\{contadorReto\(llevas, meta\)\} de \$\{meta\}/, 'el lector de pantalla dice lo que llevas sin tope');
});

console.log(`\ncheck:reto-tope ${total} pruebas ok`);
