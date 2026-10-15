import { AppState } from 'react-native';
import { aplicarModoAudio } from './nativo';
import { micFin, micInicio } from './registro';
import { TOPE_NATIVO_MS, conTope } from './tipos';

/**
 * La sesión de audio: que el modo de audio esté puesto antes de que algo suene, y que vuelva a estarlo
 * después de las dos cosas que lo tumban.
 *
 * 1. Segundo plano. expo-audio suelta el foco de audio al irse al fondo (AudioModule.kt,
 *    `OnActivityEntersBackground` → `releaseAudioFocus()`) y deja los players inactivos: el modo que se
 *    aplicó al arrancar ya no vale y todo lo que suene después sale mudo. Esto es lo que ya traía el
 *    commit 9030e, y se queda.
 * 2. Micrófono. El reconocedor de voz de Android se queda con la entrada de audio y puede dejar el modo
 *    en grabación. `conMicrofono()` SIEMPRE lo restaura en el `finally`, pase lo que pase (éxito, error,
 *    cancelación o salir de la pantalla).
 */

let listo = false;
let enCurso: Promise<void> | null = null;

// Al salir de primer plano se baja el seguro para que el siguiente asegurarAudioListo() vuelva a aplicar
// el modo. Es la autorreparación de la sesión de audio.
AppState.addEventListener('change', (estado) => {
  if (estado !== 'active') listo = false;
});

/**
 * Deja la sesión de audio lista. Corre antes de CADA reproducción (voz y efectos) y no hace nada si ya
 * lo está, así que es barata. Dos llamadas a la vez comparten la misma espera: nunca se aplica el modo
 * dos veces en paralelo.
 */
export function asegurarAudioListo(motivo = 'reproduccion'): Promise<void> {
  if (listo) return Promise.resolve();
  if (!enCurso) {
    enCurso = (async () => {
      try {
        await conTope(aplicarModoAudio(motivo), TOPE_NATIVO_MS, undefined);
        listo = true;
      } catch {
        // Si el modo no se pudo aplicar se vuelve a intentar en la siguiente reproducción, en vez de
        // quedarse creyendo que está listo.
        listo = false;
      } finally {
        enCurso = null;
      }
    })();
  }
  return enCurso;
}

/** ¿La sesión de audio está lista ahora mismo? Solo para el diagnóstico. */
export function audioListo(): boolean {
  return listo;
}

/**
 * Envuelve TODO uso del micrófono. Marca el inicio en el registro y, en el `finally`, fuerza que el modo
 * de audio se vuelva a aplicar antes de la siguiente reproducción.
 */
export async function conMicrofono<T>(fn: () => Promise<T>): Promise<T> {
  micInicio();
  try {
    return await fn();
  } finally {
    listo = false;
    // Se reaplica ya mismo (y no solo en la próxima reproducción) para que el primer sonido después de
    // hablar no tenga que esperar el viaje al nativo.
    void asegurarAudioListo('tras-microfono');
    micFin('modo restaurado');
  }
}
