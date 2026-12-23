import * as media from './media';
import * as pool from '@/services/audio/pool';
import type { SfxKey } from '@/services/audio/paquetesSfx';
import {
  esperarSfx,
  olvidarRanuras,
  pausarEfectosVivos,
  reiniciaRacha,
  tocarEfecto,
} from '@/services/audio/efectos';
import { cancelar, generacionActual, olvidarRuta, play, playAndWait } from '@/services/audio/reproductor';

/**
 * Reproductor de audio: la única puerta al audio de Wero.
 *
 * Ninguna pantalla, componente ni hook crea players: aquí se pide reproducir, reproducir lento, un efecto
 * o detener, y el pool de `audio/pool.ts` es el dueño de los (como mucho 5) players nativos de la sesión.
 * `npm run check:audio` falla si alguien se salta esta puerta.
 */

/** Efecto corto al acertar. */
export function playSuccess(): Promise<void> {
  return tocarEfecto('success');
}

/** Efecto corto y suave al fallar. Nunca debe sonar a regaño. */
export function playFail(): Promise<void> {
  return tocarEfecto('fail');
}

/** Toque muy corto y discreto: fichas, letras, cartas. */
export function playTap(): Promise<void> {
  return tocarEfecto('tap');
}

/** Pareja encontrada: un «pop» satisfactorio (Pares, Dulces). */
export function playMatch(): Promise<void> {
  return tocarEfecto('match');
}

/** Racha/combo: algo se está acumulando. */
export function playCombo(): Promise<void> {
  return tocarEfecto('combo');
}

/** La fanfarria grande, para GameEndScreen cuando el resultado es bueno. */
export function playNivelCompleto(): Promise<void> {
  return tocarEfecto('nivelCompleto');
}

/** Una pieza/carta aterriza, en Caída. */
export function playCaidaPieza(): Promise<void> {
  return tocarEfecto('caidaPieza');
}

/** Empujoncito al usar una pista de letra (Colmena y similares). */
export function playPista(): Promise<void> {
  return tocarEfecto('pista');
}

/**
 * Secuencia de fin de ronda en los juegos: primero el efecto de acierto/fallo y, cuando termina, la frase
 * correcta en inglés a velocidad normal (si autoAudio está activo).
 *
 * El corte de la voz se hace aquí a mano (los efectos ya no la cortan solos): el resultado de la ronda
 * manda sobre lo que estuviera sonando. Se puede cancelar en cualquier punto con stop(): el token queda
 * viejo y la voz nunca llega a sonar.
 */
export async function playRoundResult(
  correct: boolean,
  phrasePath: string | null,
  autoAudio: boolean
): Promise<void> {
  const key: SfxKey = correct ? 'success' : 'fail';
  cancelar();
  await tocarEfecto(key);
  const miId = generacionActual();
  await esperarSfx(key);
  if (!autoAudio || miId !== generacionActual()) return;
  await play(phrasePath);
}

/**
 * Igual que playRoundResult, pero SIEMPRE reproduce la frase completa en inglés y luego en español al
 * terminar el efecto, sin mirar «Audio automático»: para Colmena, donde oír cómo se dice correctamente
 * importa tanto si acertaste la ronda como si no.
 *
 * Si algo corta la reproducción entre el efecto y el inglés, o entre el inglés y el español (avanzar de
 * ronda, salir), no sigue: nunca deja sonando la voz de una ronda que el usuario ya dejó atrás.
 */
export async function playRoundResultBilingue(
  correct: boolean,
  phraseEn: string | null,
  phraseEs: string | null
): Promise<void> {
  const key: SfxKey = correct ? 'success' : 'fail';
  cancelar();
  await tocarEfecto(key);
  const miId = generacionActual();
  await esperarSfx(key);
  if (miId !== generacionActual()) return;

  if (phraseEn) {
    const antes = generacionActual();
    const sonó = await playAndWait(phraseEn);
    if (!sonó || generacionActual() !== antes + 1) return;
  }
  if (phraseEs) {
    await playAndWait(phraseEs);
  }
}

/**
 * Reproductores que viven fuera de este archivo (hoy, el capítulo de Lecturas y el reconocedor de voz) y
 * necesitan enterarse de un corte total. Cada uno se registra con su propia función de corte al montar y
 * se quita al desmontar; detenerTodo() las llama todas.
 */
const otrosReproductores = new Set<() => void>();

export function registrarCorte(cortar: () => void): () => void {
  otrosReproductores.add(cortar);
  return () => otrosReproductores.delete(cortar);
}

/**
 * El corte total: voz, efectos, cualquier secuencia en curso (playSequence y sleep ya revisan la
 * generación, así que no esperan su duración completa) y todo lo registrado con registrarCorte().
 */
export function detenerTodo(): void {
  stop();
  for (const cortar of otrosReproductores) {
    try {
      cortar();
    } catch {
      // Un reproductor roto no puede tumbar el corte de los demás.
    }
  }
}

/**
 * Detiene el sonido. NO destruye el pool: una pantalla al salir calla lo que suena y deja los players
 * listos para la siguiente. Recrear el pool por pantalla era volver a crear players sin parar.
 */
export function stop(): void {
  cancelar();
  pausarEfectosVivos();
}

/**
 * Libera los players nativos de verdad (remove + release). Solo al cerrar sesión o al borrar los datos:
 * con el pool fijo ya no hace falta liberar al salir de una sesión de estudio.
 */
export function releaseAudio(): void {
  reiniciaRacha();
  cancelar();
  pool.liberarTodas();
  olvidarRuta();
  olvidarRanuras();
  media.invalidate();
}

/**
 * Reproduce una secuencia con pausas. Lo usa el Modo Oído (P-09): inglés, pausa, español, pausa.
 *
 * Cada paso espera a que su audio TERMINE de sonar (playAndWait) antes de arrancar su pausa. Sin esto,
 * una frase más larga que su pausa quedaba cortada por la siguiente.
 *
 * `onStep`, si viene, se llama justo antes de reproducir cada paso con su índice.
 */
export async function playSequence(
  steps: { path: string | null; pauseMs: number }[],
  shouldContinue: () => boolean,
  onStep?: (index: number) => void
): Promise<void> {
  for (let i = 0; i < steps.length; i++) {
    if (!shouldContinue()) return;
    onStep?.(i);
    const sonó = await playAndWait(steps[i]!.path);
    // stop()/detenerTodo() ya cortó la voz mientras sonaba este paso: no sigas a la pausa.
    if (!shouldContinue() || !sonó) return;
    const generacionPaso = generacionActual();
    await sleep(steps[i]!.pauseMs, shouldContinue);
    // La pausa terminó por su cuenta, pero algo cortó el audio mientras esperaba.
    if (!shouldContinue() || generacionActual() !== generacionPaso) return;
  }
}

/**
 * Espera `ms`, o menos si `shouldContinue()` se apaga o si algo más tocó el audio mientras tanto. Así una
 * pausa entre pasos no se queda esperando su duración completa después de un detenerTodo() que la
 * pantalla todavía no reflejó en su propio shouldContinue.
 */
function sleep(ms: number, shouldContinue: () => boolean): Promise<void> {
  const miGeneracion = generacionActual();
  return new Promise((resolve) => {
    const step = 100;
    let waited = 0;
    const tick = setInterval(() => {
      waited += step;
      if (waited >= ms || !shouldContinue() || generacionActual() !== miGeneracion) {
        clearInterval(tick);
        resolve();
      }
    }, step);
  });
}

export type { SfxPackId, SfxKey } from '@/services/audio/paquetesSfx';
export {
  esperarSfx,
  guardaPaqueteDevPreferido,
  paqueteSfxActual,
  reiniciaRacha,
  setPaqueteSfx,
  setSfxEnabled,
  tocarEfecto,
} from '@/services/audio/efectos';
export { asegurarAudioListo, audioListo, conMicrofono } from '@/services/audio/sesion';
export { empezarGrabacion, grabando, terminarGrabacion } from '@/services/audio/grabacion';
export {
  alReproducir,
  cancelar,
  generacionActual,
  isPlaying,
  pauseFrase,
  play,
  playAndWait,
  playSlow,
  progresoFrase,
  resumeFrase,
  saltarFrase,
  waitUntilDone,
  type ArranqueFrase,
  type OpcionesReproduccion,
} from '@/services/audio/reproductor';
export {
  MAX_OYENTES_VIVOS,
  MAX_PLAYERS_VIVOS,
  contadores as contadoresAudio,
  reiniciar as reiniciarRegistroAudio,
  reporte as reporteAudio,
  setPantalla as setPantallaAudio,
  ultimosEventos as eventosAudio,
  type ContadoresAudio,
  type EventoAudio,
} from '@/services/audio/registro';
export { pruebaConMicrofono, pruebaDeEstres, type ResultadoPrueba } from '@/services/audio/diagnostico';
