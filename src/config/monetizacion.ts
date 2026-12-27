/**
 * Los anuncios del plan gratis (config/anuncios.ts). En `false` (hoy): no se pinta nada, la biblioteca de AdMob nunca
 * arranca y la app no pide el identificador de publicidad.
 *
 * Antes de poner esto en `true`: GUIA-ADMOB.md, paso a paso. Hay que cambiar los ids de prueba por los reales, quitar
 * el bloqueo del identificador de publicidad en app.json y declarar los anuncios en Play Console y en el aviso.
 */
export const ANUNCIOS_ACTIVOS = false;

/**
 * Vender los planes con Google Play. En `false` (hoy) la pantalla Planes dice «Muy pronto» y la biblioteca de cobros
 * nunca se carga. Antes de poner esto en `true`: los tres productos creados en Play Console, el secreto
 * PLAY_CUENTA_SERVICIO en el Worker de voz y el aviso de privacidad al día (GUIA-PLAY-CONSOLE.md, paso a paso).
 */
export const COBROS_ACTIVOS = false as boolean;
