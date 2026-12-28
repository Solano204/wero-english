/**
 * El contrato del audio: lo que el pool necesita de un player nativo, y los topes de tiempo.
 *
 * Este archivo es PURO a propósito (sin expo-audio, sin React Native): es lo que permite probar el pool
 * con players simulados desde Node (`npm run check:audio`). El único archivo que habla con expo-audio es
 * `nativo.ts`, que implementa estas interfaces.
 */

/** Un `require()` de un archivo empaquetado, o un archivo en disco. Lo mismo que acepta expo-audio. */
export type FuenteAudio = number | { uri: string };

/** La foto que manda el player nativo cada vez que cambia algo. */
export interface EstadoNativo {
  playing: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
}

/**
 * Un player nativo visto desde el pool. `liberar()` es la pieza clave: en expo-audio, `remove()` SOLO
 * saca el player del registro del módulo y NO libera el ExoPlayer (ver docs/AUDIO_DIAGNOSTICO.md);
 * la implementación de `liberar()` hace `remove()` y además `release()`, que es lo que de verdad suelta
 * el AudioTrack y el decodificador.
 */
export interface PlayerNativo {
  play(): void;
  pause(): void;
  seekTo(seg: number): Promise<void>;
  setPlaybackRate(rate: number, corregirTono: boolean): void;
  setVolumen(v: number): void;
  setMudo(m: boolean): void;
  /** Cambia de archivo SIN crear otro player: es lo que sustituye a createAudioPlayer por reproducción. */
  replace(fuente: FuenteAudio): void;
  /** Un solo oyente por player, puesto al crearlo. Devuelve cómo quitarlo. */
  escuchar(cb: (e: EstadoNativo) => void): () => void;
  /** remove() + release(): lo único que de verdad libera el player nativo. */
  liberar(): void;
}

export interface FabricaPlayers {
  crear(fuente: FuenteAudio | null, intervaloMs: number): PlayerNativo;
}

/** Cuánto tarda como mucho un player en pasar de play() a playing=true. */
export const ARRANQUE_TIMEOUT_MS = 1500;
/** Cuánto se espera a que baje un audio que falta antes de que lo diga la voz del teléfono. */
export const ESPERA_DESCARGA_MS = 1200;
/** Colchón sobre la duración real, por si el reporte del player se queda corto. */
export const FIN_MARGEN_MS = 2000;
/** Si no se conoce la duración, tope duro razonable. */
export const FIN_TIMEOUT_SIN_DURACION_MS = 15000;
export const POLL_MS = 60;
/** Tope de un await nativo suelto (modo de audio, seekTo): si no vuelve, se sigue sin él. */
export const TOPE_NATIVO_MS = 1500;
/** Tope absoluto de un paso de la cola de voz: nadie que espere un play() se queda colgado. */
export const TOPE_ABSOLUTO_MS = 3000;
/** Ningún candado ni espera interna del servicio pasa de aquí (requisito del arreglo 1.3.2). */
export const TOPE_CANDADO_MS = 3000;

export function conTope<T>(promesa: Promise<T>, ms: number, siExpira: T): Promise<T> {
  let vencido: ReturnType<typeof setTimeout>;
  const tope = new Promise<T>((resolve) => {
    vencido = setTimeout(() => resolve(siExpira), ms);
  });
  return Promise.race([promesa, tope]).finally(() => clearTimeout(vencido));
}
