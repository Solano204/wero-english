/**
 * Los anuncios del plan gratis (diseño: grupo-10). Solo cuentan con ANUNCIOS_ACTIVOS encendido (monetizacion.ts).
 *
 * Estas unidades son las de PRUEBA oficiales de Google: enseñan anuncios de mentira y no pagan. Las reales se crean en
 * AdMob y se cambian aquí, junto con el id de la app en app.json (GUIA-ADMOB.md, paso a paso). Nunca se prueba la app
 * con las reales: tocar los anuncios propios hace que Google cierre la cuenta.
 */
export const ANUNCIOS = {
  unidades: {
    nativo: 'ca-app-pub-3940256099942544/2247696110',
    banner: 'ca-app-pub-3940256099942544/6300978111',
    pantalla: 'ca-app-pub-3940256099942544/1033173712',
    premio: 'ca-app-pub-3940256099942544/5224354917',
  },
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
