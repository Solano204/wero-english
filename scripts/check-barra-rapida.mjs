/**
 * check:barra-rapida — the tab bar is still again about half a second after a tap (v25 review, 1 ene 2027).
 *
 * On the POCO the new tab's content was drawn in ≤0.5 s, but the bar kept moving until ~1 s: the pill's spring
 * (damping 16, stiffness 190, mass 1.1) and the icon's 1 → 1.12 → 1 pulse (150 + 150 ms). Now the pill is a spring
 * with a fixed 300 ms and the pulse 100 + 100 ms.
 *
 *   npm run check:barra-rapida
 */
import assert from 'node:assert/strict';
import { leer } from './lib/importarTs.mjs';

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const motion = leer('src/theme/motion.ts');
const barra = leer('src/app/navegacion/TabNavigator.tsx');
const pildora = leer('src/app/navegacion/PildoraLiquida.tsx');

prueba('la píldora llega con un resorte de 300 ms, sin rebote de más', () => {
  const liquido = /liquido: \{([^}]*)\}/.exec(motion)?.[1] ?? '';
  assert.match(liquido, /duration: 300\b/, `el resorte de la píldora no dura 300 ms: ${liquido}`);
  assert.match(liquido, /dampingRatio: 0\.9\b/, 'la píldora rebota de más');
  assert.match(pildora, /withSpring\(destino, motionSpring\.liquido\)/, 'la píldora no usa el resorte de la barra');
});

prueba('el pulso del ícono dura 100 + 100 ms', () => {
  assert.match(barra, /const PULSO_MS = 100;/);
  const pulso = barra.slice(barra.indexOf('withSequence('), barra.indexOf('));', barra.indexOf('withSequence(')));
  assert.equal((pulso.match(/duration: PULSO_MS/g) ?? []).length, 2, 'el pulso usa otra duración');
});

prueba('en total, la barra queda quieta en menos de medio segundo desde que cambia la pestaña', () => {
  const cola = Number(/ms: (\d+),/.exec(motion.slice(motion.indexOf('export const motionEscalon')))?.[1]);
  assert.ok(300 + cola <= 400 && 2 * 100 <= 400, 'la barra se mueve más de lo que dura la entrada de la pestaña');
});

console.log(`\ncheck:barra-rapida ${total} pruebas ok`);
