/**
 * check:colmena-ritmo — the next Colmena round shows up in about 0.45 s of animation (v25 review, 1 ene 2027).
 *
 * After «Siguiente» the panel left in 300 ms, then the tiles came in over up to 300 ms plus a 220 ms fade each:
 * about 1 s measured on the POCO. Now 150 + 120 + 150. The round still changes with one timer and one panel at a
 * time: no second panel is mounted during the exit (the v24 ANR was about how many animated views exist, see
 * check:parches-nativos).
 *
 *   npm run check:colmena-ritmo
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
const bloque = (nombre) => motion.slice(motion.indexOf(`export const ${nombre} = {`), motion.indexOf('}', motion.indexOf(`export const ${nombre} = {`)));
const valor = (nombre, clave) => Number(new RegExp(`\\b${clave}: (\\d+),`).exec(bloque(nombre))?.[1]);
const motionColmena = { salida: valor('motionColmena', 'salida') };
const motionDuration = { rapido: valor('motionDuration', 'rapido') };
const panal = leer('src/features/juegos/colmena/components/Panal.tsx');
const hexagono = leer('src/features/juegos/colmena/components/Hexagono.tsx');
const ronda = leer('src/features/juegos/colmena/hooks/useRondaColmena.ts');
const numero = (texto, nombre) => Number(new RegExp(`const ${nombre} = (\\d+);`).exec(texto)?.[1]);

prueba('la salida del panal dura 150 ms', () => {
  assert.equal(motionColmena.salida, 150);
});

prueba('las fichas de la ronda nueva entran en escalera de a lo más 120 ms y se aclaran en 150 ms', () => {
  assert.equal(numero(panal, 'ENTRADA_TOPE_MS'), 120);
  const alMontar = hexagono.slice(hexagono.indexOf('const alMontar'), hexagono.indexOf('useEffect(() => alMontar()'));
  assert.match(alMontar, /duration: motionDuration\.rapido,/, 'la ficha se aclara con otra duración');
  assert.equal(motionDuration.rapido, 150);
});

prueba('en total, la ronda nueva se arma en unos 0.45 s de animación', () => {
  const total = motionColmena.salida + numero(panal, 'ENTRADA_TOPE_MS') + motionDuration.rapido;
  assert.ok(total <= 450, `son ${total} ms`);
});

prueba('la ronda cambia con un solo temporizador, al acabar la salida: nunca dos panales a la vez', () => {
  assert.equal((ronda.match(/setTimeout\(avanzarRonda, motionColmena\.salida\)/g) ?? []).length, 1);
});

console.log(`\ncheck:colmena-ritmo ${total} pruebas ok`);
