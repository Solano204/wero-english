import * as pool from './pool';
import { fallaGrave, fallo } from './registro';
import { ARRANQUE_TIMEOUT_MS, TOPE_NATIVO_MS, conTope } from './tipos';

/**
 * La red de seguridad de la ranura de voz: si un play() no arranca, se rehace el player.
 *
 * Un player que recibió play() y no arranca nunca (perdió el foco de audio, quedó en error tras ir a
 * segundo plano, un seek nativo que no volvió) se seguía reutilizando: desde ahí nada sonaba hasta
 * reiniciar la app. A ARRANQUE_TIMEOUT_MS sin sonar:
 *
 *  1. primer intento: se libera ESE player en nativo (remove + release), se crea uno solo en su lugar y
 *     se reintenta desde la misma posición;
 *  2. si vuelve a fallar: se rehace TODO el pool y queda anotado como falla grave, visible en Ajustes →
 *     Diagnóstico de audio.
 *
 * No toca el token de reproducción: para quien escucha es la misma reproducción. Recibe `vigente()` en
 * vez de leer el token del reproductor para no cerrar un ciclo de imports (ver `npm run check:capas`).
 */

export interface Vigilancia {
  /** ¿Esta reproducción sigue siendo la actual? Si no, no hay nada que rescatar. */
  vigente: () => boolean;
  rate: number;
  /** Desde qué segundo reintentar (0 salvo que se estuviera reanudando una pausa). */
  desde: number;
  /** Para anotar qué no arrancó. */
  ruta: string;
}

export function vigilarArranque(v: Vigilancia, intento = 0): void {
  setTimeout(() => {
    const r = pool.voz();
    if (!v.vigente() || !r.player || pool.suena(r) || !r.arrancando) return;
    fallo(v.ruta, intento === 0 ? 'no arrancó: se rehace el player' : 'no arrancó al reintentar');

    if (intento > 0) {
      // Segundo fallo seguido: el problema no es un player suelto. Se rehace todo y queda anotado.
      fallaGrave(`la voz no arranca ni tras rehacer el player (${v.ruta})`);
      pool.recrearTodas('voz sin arrancar dos veces');
      void reintentar(v, 1);
      return;
    }
    void reintentar(v, 0);
  }, ARRANQUE_TIMEOUT_MS);
}

async function reintentar(v: Vigilancia, intento: number): Promise<void> {
  try {
    const r = pool.voz();
    if (intento === 0 && !pool.recrear(r, 'la voz no arrancó')) return;
    if (!v.vigente() || !r.player) return;
    pool.prepararParaSonar(r, v.rate, true);
    if (v.desde > 0) await conTope(r.player.seekTo(v.desde), TOPE_NATIVO_MS, undefined);
    if (!v.vigente() || !r.player) return;
    r.player.play();
    pool.marcar(r, { arrancando: true });
    // Solo se vigila el primer reintento: el segundo ya rehízo el pool y no hay otro recurso.
    if (intento === 0) vigilarArranque(v, 1);
  } catch (err) {
    fallo(v.ruta, `no se pudo rehacer el player: ${String(err)}`);
  }
}
