/**
 * check:cazala-partida — a Cázala game is recorded, so Progreso stops saying «Sin jugar» (v25 review, 1 ene 2027).
 *
 * Cázala never called logGame: Progreso counts the rows of juego_log, so it said «Sin jugar» forever, even after
 * the 20 rounds. Now the game is recorded when the screen closes (finished or left early) if at least one round
 * was checked.
 *
 *   npm run check:cazala-partida
 */
import assert from 'node:assert/strict';
import { importarTs, leer } from './lib/importarTs.mjs';

let total = 0;
function prueba(nombre, fn) {
  fn();
  total++;
  console.log(`  ok  ${nombre}`);
}

const { PARTIDA_VACIA, sumarRonda, partidaCazala } = await importarTs('src/features/juegos/cazala/logic/ronda.ts');

prueba('sin ninguna ronda revisada no hay partida que guardar', () => {
  assert.equal(partidaCazala(PARTIDA_VACIA), null);
});

prueba('cada ronda revisada cuenta, y las ganadas aparte', () => {
  const p = [true, false, true].reduce((acc, gano) => sumarRonda(acc, gano), PARTIDA_VACIA);
  assert.deepEqual(partidaCazala(p), { rondas: 3, aciertos: 2 });
  assert.deepEqual(PARTIDA_VACIA, { jugadas: 0, ganadas: 0 }, 'sumar no cambia la partida vacía');
});

prueba('la pantalla guarda la partida al cerrarse, terminada o a medias', () => {
  const hook = leer('src/features/juegos/cazala/hooks/useRondaCazala.ts');
  assert.match(hook, /import \{ applyGameGrade, registrarPartida \} from '@\/data\/repos\/juegos'/);
  assert.match(leer('src/data/repos/juegos.ts'), /return logGame\(usuarioId, juego, rondas, aciertos\);/, 'registrarPartida no escribe en el registro de partidas');
  assert.match(hook, /partida\.current = sumarRonda\(partida\.current, gano\)/, 'revisar no cuenta la ronda');
  const limpieza = hook.slice(hook.indexOf('return () => {'), hook.indexOf('}, []);', hook.indexOf('return () => {')));
  assert.match(limpieza, /partidaCazala\(partida\.current\)/, 'al cerrar la pantalla no se mira la partida');
  assert.match(limpieza, /registrarPartida\(usuario\.id, 'cazala', jugada\.rondas, jugada\.aciertos\)/, 'al cerrar la pantalla no se guarda la partida');
});

console.log(`\ncheck:cazala-partida ${total} pruebas ok`);
