/**
 * Shadowing: oír una frase, repetirla encima y compararse. Sale del catálogo principal: cada frase trae su audio en
 * inglés y el lento (atempo 0.72) se nombra con la regla fija rutaLenta (src/config/medios.ts), que llega como
 * parámetro porque domain no importa config.
 */
export interface FraseShadowing {
  id: number;
  en: string;
  es: string;
  audio: string;
  audioLento: string;
}

/** Lo que shadowing lee de cada entrada del catálogo. */
export interface EntradaShadowing {
  id: number;
  phrase: string;
  spanish_main: string;
  audio_en: string | null;
  vulgaridad: number;
}

/** Las frases con inglés, español y audio. Con Modo Limpio se van las de vulgaridad 2. */
export function frasesShadowing(
  entradas: readonly EntradaShadowing[],
  modoLimpio: boolean,
  rutaLenta: (ruta: string) => string
): FraseShadowing[] {
  return entradas
    .filter((e) => e.phrase && e.spanish_main && e.audio_en)
    .filter((e) => !(modoLimpio && e.vulgaridad === 2))
    .map((e) => ({ id: e.id, en: e.phrase, es: e.spanish_main, audio: e.audio_en!, audioLento: rutaLenta(e.audio_en!) }));
}

/** La siguiente frase; al final vuelve a la primera. */
export const siguienteIndice = (i: number, total: number): number => (total > 0 ? (i + 1) % total : 0);

/** La anterior; antes de la primera está la última. */
export const anteriorIndice = (i: number, total: number): number => (total > 0 ? (i - 1 + total) % total : 0);

/** Lo que hace la pantalla con la grabación: nada todavía, grabando, o ya hay una toma para comparar. */
export type FaseShadowing = 'sin_toma' | 'grabando' | 'con_toma';

/** Grabar empieza una toma nueva (la anterior se descarta); detener deja la toma lista para comparar. */
export function faseTrasGrabar(fase: FaseShadowing, uri: string | null): FaseShadowing {
  if (fase === 'grabando') return uri ? 'con_toma' : 'sin_toma';
  return 'grabando';
}
