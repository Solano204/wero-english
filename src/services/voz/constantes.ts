/* Los tiempos y opciones de una escucha (services/voz.ts). Van aparte para que voz.ts quede en menos de 400 líneas. */

/** Tras cortar el audio de la app, cuánto esperar antes de abrir el micrófono (que no se cuele la cola del sonido). */
export const ESPERA_TRAS_CORTE_MS = 250;
/** Si llega `end` sin resultado, cuánto esperar por un `result` tardío antes de cerrar. */
export const MARGEN_TRAS_END_MS = 400;
/** Al llegar al tope se pide el resultado (`stop`); cuánto esperarlo. */
export const MARGEN_TRAS_STOP_MS = 700;
/** Con `grabar`, cuánto se espera el archivo (evento `audioend`) después del resultado antes de seguir sin él. */
export const MARGEN_AUDIOEND_MS = 800;
/** Tope de escucha desde `start`. */
export const TOPE_MS = 8000;
/** Si el reconocedor nunca avisa que ya escucha, se deja de esperar. */
export const TOPE_ARRANQUE_MS = 4000;
/** Cada cuánto manda el volumen el reconocedor. */
export const INTERVALO_VOLUMEN_MS = 80;
/** Alternativas que se piden. */
export const ALTERNATIVAS = 5;

/**
 * Silencios del reconocedor de Android (RecognizerIntent). Por omisión corta muy rápido una palabra de una sílaba o
 * si tardas un instante en empezar. Con esto: no termina antes de 2 s (da tiempo a tomar aire y decir «ship»), y tras
 * dejar de oír voz espera 1.2–1.5 s antes de dar por terminado. La documentación de Android advierte que, según el
 * reconocedor, «estos valores pueden no tener efecto»: el de Google en algunas versiones los ignora. Por eso además
 * hay margen tras `end` y respaldo con el último parcial.
 */
export const SILENCIOS_ANDROID = {
  EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS: 2000,
  EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 1500,
  EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 1200,
};

/** Errores con los que el reconocedor del teléfono dice «así no puedo»: se vuelve a intentar con el del sistema. */
export const ERRORES_SIN_DISPOSITIVO = new Set(['language-not-supported', 'service-not-allowed', 'not-allowed']);
