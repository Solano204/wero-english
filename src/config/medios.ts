/**
 * De dónde se bajan los medios que no vienen en el APK.
 *
 * El bucket es público de lectura: la app no lleva llaves ni tokens. Cuando haya dominio propio, solo cambia la base.
 */
export const MEDIOS_URL_BASE = 'https://pub-8f3d540ff3b04ed695a071b903c9d4b3.r2.dev';

/**
 * Solo pruebas, y solo cuenta en `__DEV__`: hace como si nada viniera en el APK, para ver la descarga de R2 en acción.
 * En un release no tiene efecto aunque se quede en true.
 */
export const MEDIOS_IGNORAR_EMPAQUETADO = false;

/** Cuántas descargas corren a la vez en una precarga. */
export const MEDIOS_DESCARGAS_SIMULTANEAS = 3;

/** Tras un 404/403 (o la red caída después de sus reintentos), cuánto se espera antes de volver a pedir la misma ruta. */
export const MEDIOS_REINTENTO_MS = 60_000;

/** 429 = «más despacio», no «no existe»: hasta 5 intentos con espera 1 s, 2 s, 4 s, 8 s (o lo que diga Retry-After), con tope. */
export const MEDIOS_429_INTENTOS = 5;
export const MEDIOS_429_TOPE_MS = 30_000;

/** Error de red o tiempo agotado: 3 reintentos (1 s, 2 s, 4 s) y se suelta. */
export const MEDIOS_RED_REINTENTOS = 3;
export const MEDIOS_TIEMPO_MAXIMO_MS = 20_000;

/** Freno global: 3 o más 429 en 10 s bajan a 1 descarga a la vez, hasta pasar 30 s sin ninguno. */
export const MEDIOS_FRENO_UMBRAL = 3;
export const MEDIOS_FRENO_VENTANA_MS = 10_000;
export const MEDIOS_FRENO_CALMA_MS = 30_000;

/** Las rutas que la app puede pedir: sin `..`, sin esquemas, solo audio e imagen. */
const RUTA_VALIDA = /^(aud|img)\/[A-Za-z0-9_\-/]+\.(mp3|m4a|webp|png|jpg)$/;

export function esRutaDeMedio(ruta: string): boolean {
  return RUTA_VALIDA.test(ruta) && !ruta.includes('//');
}

/**
 * La ruta en el bucket. Es la misma de la app salvo el audio de las frases del catálogo, que en la app va suelto
 * (`aud/12_en.mp3`) y en el bucket vive en `aud/frases/12_en.mp3`.
 */
export function rutaRemota(ruta: string): string {
  return /^aud\/[^/]+$/.test(ruta) ? `aud/frases/${ruta.slice(4)}` : ruta;
}

export function urlDeMedio(ruta: string): string {
  return `${MEDIOS_URL_BASE}/${rutaRemota(ruta)}`;
}
