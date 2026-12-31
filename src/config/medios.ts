/**
 * De dónde se bajan los medios que no vienen en el APK.
 *
 * El bucket es público de lectura: la app no lleva llaves ni tokens. Cuando haya dominio propio, solo cambia la base.
 */
export const MEDIOS_URL_BASE = 'https://wero-medios.carlosjosuelopezsolano98.workers.dev';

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
 * Versión de cada carpeta en el bucket. Un medio regenerado nunca se sube con el nombre viejo (el Worker lo sirve con
 * caché `immutable` de un año): se sube a la carpeta de la versión nueva y aquí cambia la versión. Vacío = sin versión.
 * Las rutas de la app y de medios.json no llevan versión; los archivos viejos se quedan en el bucket donde estaban.
 */
export const MEDIOS_VERSION: Readonly<Record<'aud' | 'img', string>> = { aud: 'v2', img: '' };

/**
 * Las imágenes que cambiaron después de publicarse, cada una con su versión: `'img/200.webp': 'v2'` vive en
 * `img/v2/200.webp`. Va una por una y no toda la carpeta para que quien ya bajó todo solo baje esas, no los 128 MB.
 * Cómo cambiar una: docs/MEDIOS.md.
 */
export const IMAGENES_RENOVADAS: Readonly<Record<string, string>> = {};

/**
 * La ruta en el bucket. Es la misma de la app salvo dos cosas: el audio de las frases del catálogo, que en la app va
 * suelto (`aud/12_en.mp3`) y en el bucket vive en `aud/frases/12_en.mp3`, y la versión de la carpeta
 * (`aud/v2/frases/12_en.mp3`).
 */
export function rutaRemota(ruta: string): string {
  const enBucket = /^aud\/[^/]+$/.test(ruta) ? `aud/frases/${ruta.slice(4)}` : ruta;
  const corte = enBucket.indexOf('/');
  const version = IMAGENES_RENOVADAS[ruta] ?? MEDIOS_VERSION[enBucket.slice(0, corte) as keyof typeof MEDIOS_VERSION];
  return version ? `${enBucket.slice(0, corte)}/${version}${enBucket.slice(corte)}` : enBucket;
}

/**
 * El audio lento (atempo 0.72) de una frase: `aud/12_en.mp3` → `aud/12_en_lento.mp3`. Es regla fija, como rutaRemota:
 * los lentos del catálogo no llevan fila en medios.json. Solo existen para `audio_en`.
 */
export function rutaLenta(ruta: string): string {
  return ruta.replace(/\.mp3$/, '_lento.mp3');
}

/** Todo lo que suena o se ve en una frase: inglés, su lento, español e imagen. Un pack es la suma de sus frases. */
export function mediosDeFrase(e: { audio_en: string | null; audio_es: string | null; imagen: string | null }): string[] {
  return [e.audio_en, e.audio_en && rutaLenta(e.audio_en), e.audio_es, e.imagen].filter((r): r is string => Boolean(r));
}

/** El audio de un escenario de Aventura: en sus JSON va suelto (`esc01_a1n1.mp3`); en la app, en `aud/esc/`.
 * Sin versión, como toda ruta de la app: rutaRemota() le pone MEDIOS_VERSION.aud en el bucket (`aud/v2/esc/`).
 */
export function rutaEscenario(nombre: string): string {
  return `aud/esc/${nombre}`;
}

/**
 * Lo que pesa de verdad cada parte de «Descargar todo»: [archivos, bytes] del bucket. Es el único origen de los tamaños que
 * se dicen de la descarga completa. Lo mide `npm run paquetes -- pesos`, y `armar` no sigue si no cuadra.
 */
export const PESOS = {
  frases: [10_332, 74_797_839],
  esc: [4_238, 49_714_167],
  gram: [8_061, 65_826_033],
  phrasal: [6_724, 58_620_017],
  otros: [553, 2_880_789],
  img: [3_776, 133_936_296],
} as const;

/** De qué parte es una ruta de la app. */
export function parteDe(ruta: string): keyof typeof PESOS {
  if (ruta.startsWith('img/')) return 'img';
  const carpeta = /^aud\/(?:([a-z]+)\/)?/.exec(ruta)?.[1];
  if (carpeta === undefined) return 'frases';
  return carpeta === 'esc' || carpeta === 'gram' || carpeta === 'phrasal' ? carpeta : 'otros';
}

const sumaPesos = (i: 0 | 1): number => Object.values(PESOS).reduce((suma, p) => suma + p[i], 0);

/** Lo que lleva «Descargar todo», para ofrecerlo sin recorrer el contenido. `check:sin-internet` lo compara con lo real. */
export const PAQUETE_ARCHIVOS = sumaPesos(0);
export const PAQUETE_MB = Math.round(sumaPesos(1) / 1_048_576);

/** Los zips por sección de «Descargar todo» (scripts/paquetes.mjs). Mientras el manifest no exista, baja archivo por archivo. */
export const RUTA_PAQUETES = 'paquetes/manifest.json';
/** Lo que se pide de un zip en cada petición: todo Wero son unas 100, lejos de las 120 por minuto del Worker. */
export const PAQUETE_PEDAZO = 4 * 1_048_576;
/** Por pedazo: alcanza con medio megabit por segundo. */
export const PAQUETE_TIEMPO_MAXIMO_MS = 90_000;
/** Con menos archivos por traer de un zip, se piden sueltos. */
export const PAQUETE_MINIMO_ARCHIVOS = 60;

/** El promedio de su parte: archivo por archivo se aproxima, y la suma de todos da el peso real. */
export function pesoEstimado(ruta: string): number {
  const [archivos, bytes] = PESOS[parteDe(ruta)];
  return bytes / archivos;
}

export function urlDeMedio(ruta: string): string {
  return `${MEDIOS_URL_BASE}/${rutaRemota(ruta)}`;
}
