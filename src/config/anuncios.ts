/**
 * Los anuncios del plan gratis (diseño: grupo-10). Solo cuentan con ANUNCIOS_ACTIVOS encendido (monetizacion.ts).
 *
 * En desarrollo (__DEV__) van las unidades de PRUEBA oficiales de Google: anuncios de mentira que no pagan. Solo el build
 * de release usa la unidad real de pantalla completa, la única que se enseña. Nunca se tocan los anuncios propios: Google
 * cierra la cuenta. El id de la app (app.json) es el real en los dos (PLAN-ADMOB-APK23.md, sección 9).
 */
const DE_PRUEBA = {
  nativo: 'ca-app-pub-3940256099942544/2247696110',
  banner: 'ca-app-pub-3940256099942544/6300978111',
  pantalla: 'ca-app-pub-3940256099942544/1033173712',
  premio: 'ca-app-pub-3940256099942544/5224354917',
};
/** __DEV__ lo inyecta Metro; se lee así para que también cargue en node (las pruebas). */
const enDesarrollo = (globalThis as { __DEV__?: boolean }).__DEV__ === true;

export const ANUNCIOS = {
  unidades: enDesarrollo ? DE_PRUEBA : { ...DE_PRUEBA, pantalla: 'ca-app-pub-4703469984786134/3455412583' },
  /** Lo mínimo entre un anuncio a pantalla completa y el siguiente. */
  esperaPantallaMs: 5 * 60_000,
  /** Un segundo toque tan seguido, mientras abre el anuncio, no cuenta. */
  dobleToqueMs: 3_000,
  /** Lo que dura sin anuncios quien vio uno con premio. */
  premioMs: 30 * 60_000,
  /** Google descarta un anuncio cargado hace una hora: uno más viejo ya no se enseña. */
  caducaMs: 55 * 60_000,
} as const;

/**
 * Los candados de contenido de antes («ver anuncio y abrir» en Niveles, Gramática y Descargas). Apagados: en el plan
 * gratis se usa toda la app, con anuncios, y lo único que da un anuncio con premio es tiempo sin anuncios.
 */
export const MUROS_ACTIVOS = false as boolean;
