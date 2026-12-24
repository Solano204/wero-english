/**
 * Paleta del sistema de diseño claro (v7 — Vidrio escarchado).
 *
 * Basada en WERO_MOCKUPS/INDICE.md:
 * - Regla 60-30-10: fondo `#F5F8FF`, texto `#0B0F1A`, azul `#2F6BFF`
 *   reservado para acción primaria y pestaña activa.
 * - Tarjetas de vidrio escarchado (`cardVidrio` sobre BlurView), borde blanco
 *   de 1px y sombra azulada suave (`shadow`).
 * - Acentos semánticos solo donde se indica: ámbar `#C9872A` para avisos de
 *   lenguaje fuerte, terracota `#B5563F` para tachados y acciones destructivas.
 *
 * Los tokens de texto/ícono (`accent`, `textFaint`, `correct`, `wrong`,
 * `riskStrong`) garantizan contraste WCAG AA (≥ 4.5:1) sobre todas las
 * superficies claras.
 */

export const color = {
  // Fondos 60%: cielo pálido frío (#F5F8FF), nunca blanco puro en superficies grandes.
  bg: '#F5F8FF',
  /** Extremo inferior del fondo sutil de pantalla. */
  bgFin: '#EDF3FF',
  /** Extremo superior del fondo sutil de pantalla. */
  bgAlto: '#F8FAFF',
  /** Superficie base de tarjeta clara (respaldo sólido bajo vidrio). */
  surface: '#FAFCFF',
  /** Superficie secundaria (secciones agrupadas, bloques informativos, inputs). */
  surfaceAlt: '#EEF3FF',
  /** Superficie elevada / chips y píldoras neutras. */
  surfaceHigh: '#E3ECFF',
  surfaceSolida: '#FAFCFF',
  /** `surface` transparente para desvanecidos laterales. */
  surfaceSinAlfa: 'rgba(250, 252, 255, 0)',
  /**
   * Superficie de tarjeta: el blanco al 72 % de antes, ya mezclado sobre `bg`. Opaca a propósito: en Android la sombra
   * (`elevation`) no se pinta bajo el centro de la vista, y con fondo translúcido ese hueco se veía como una banda clara.
   */
  cardVidrio: '#FCFDFF',
  /** La tarjeta translúcida original, solo para donde hay desenfoque real detrás (iOS): ver `FONDO_VIDRIO`. */
  cardVidrioTranslucido: 'rgba(255, 255, 255, 0.72)',

  // Texto 30%: tinta profunda (#0B0F1A) y neutros fríos legibles sobre claro.
  text: '#0B0F1A',
  textMuted: '#434C63',
  textFaint: '#57627D',

  // Escala 50–900 de los neutros fríos (de claro a tinta).
  neutral50: '#F5F8FF',
  neutral100: '#E3ECFF',
  neutral200: '#C8D3EA',
  neutral300: '#9AA7C2',
  neutral400: '#72809D',
  neutral500: '#57627D',
  neutral600: '#434C63',
  neutral700: '#2A3245',
  neutral800: '#161B29',
  neutral900: '#0B0F1A',

  border: '#DCE5F7',
  borderStrong: '#B8C7E8',
  /** Borde blanco de 1px característico de las tarjetas de vidrio escarchado. */
  bordeVidrio: 'rgba(255, 255, 255, 0.92)',

  // Azul Wero 10%: `primario` (#2F6BFF) para rellenos y pestaña activa;
  // `accent` (#1E54E6) para texto e íconos sobre superficies claras (≥ 5.4:1).
  accent: '#1E54E6',
  accentSoft: 'rgba(47, 107, 255, 0.12)',
  accentDeep: '#1E54E6',
  accent50: '#EDF3FF',
  accent100: '#D9E5FF',
  accent200: '#B0CAFF',
  accent300: '#73A0FF',
  accent400: '#2F6BFF',
  accent500: '#1E54E6',
  accent600: '#1844C2',
  accent700: '#13369B',
  accent800: '#10265C',
  accent900: '#0B1A40',

  onAccent: '#FFFFFF',

  /** Superficie de contraste (p. ej. consola o badges de alto énfasis). */
  contraste: '#10265C',
  onContraste: '#F5F8FF',
  contraste50: '#EDF3FF',
  contraste100: '#D9E5FF',
  contraste200: '#B0CAFF',
  contraste300: '#73A0FF',
  contraste400: '#2F6BFF',
  contraste500: '#1E54E6',
  contraste600: '#1844C2',
  contraste700: '#13369B',
  contraste800: '#10265C',
  contraste900: '#091436',

  correct: '#107A4C',
  correctSoft: 'rgba(16, 122, 76, 0.12)',
  correctDeep: '#0C5E3A',
  /** Fallo en ámbar legible sobre superficies claras. */
  wrong: '#965D0E',
  wrongSoft: 'rgba(201, 135, 42, 0.14)',
  wrongDeep: '#7A4908',

  /** Estrellas y logros. */
  star: '#965D0E',
  starBrillo: '#E5A823',
  starFilo: 'rgba(201, 135, 42, 0.36)',

  /** Acento ámbar del INDICE.md (#C9872A) para avisos de lenguaje fuerte (en `tokens.ts#acento`). */
  riskWarn: '#965D0E',
  riskWarnSoft: 'rgba(201, 135, 42, 0.14)',

  /** Acento terracota del INDICE.md (#B5563F) para tachados y acciones destructivas (en `tokens.ts#acento`). */
  terracotaSoft: 'rgba(181, 86, 63, 0.12)',
  riskStrong: '#A63E28',
  riskStrongSoft: 'rgba(181, 86, 63, 0.14)',

  // Colores de mundo (escala de azules legibles sobre superficies claras; se distinguen por ícono).
  world: {
    dia_a_dia: '#1E54E6',
    calle: '#2458DF',
    dinero: '#295CD6',
    gente: '#2E5FCC',
    cultura: '#3362C2',
    tech: '#3764B8',
    legal: '#3B66AD',
    fonetica: '#3E67A3',
  },

  /** Colores de Dulces (Okabe-Ito para daltonismo, contenido de juego). */
  dulce: {
    amarillo: '#F0E442',
    naranja: '#F5A900',
    celeste: '#50B2E9',
    verde: '#00956D',
    rosa: '#CE7DA9',
    azul: '#006EAC',
  },

  /** Velo claro de la hoja de respuesta. */
  velo: 'rgba(245, 248, 255, 0.94)',
  /** Filo blanco superior de una superficie. */
  filo: 'rgba(255, 255, 255, 0.9)',

  correctFondo: '#E6F6EE',
  wrongFondo: '#FDF4E7',

  textSobrePortada: 'rgba(11, 15, 26, 0.14)',
  veloPortada: 'rgba(245, 248, 255, 0.45)',
  /** Carril vacío de ProgressBar sobre superficie clara. */
  trackFondo: '#DCE5F7',
  /** Velo del muro de desbloqueo sobre BlurView. */
  veloMuro: 'rgba(245, 248, 255, 0.78)',
  /** El muro sin desenfoque (Android): casi opaco, para que lo bloqueado no se lea a través. */
  veloMuroOpaco: 'rgba(245, 248, 255, 0.96)',
  /** Velo de la barra de pestañas flotante sobre BlurView. */
  veloBarra: 'rgba(255, 255, 255, 0.78)',
  accentBorde: 'rgba(47, 107, 255, 0.28)',
  biselSombra: 'rgba(26, 46, 102, 0.18)',
  /** Sombra azulada suave (INDICE.md). */
  shadow: '#1A2E66',
  notifAndroid: '#2F6BFF',

  // ── Bloques principales ──
  /** Azul primario del sistema (derivado de #2F6BFF, ajustado a #2D68FF para ≥ 4.5:1 AA con blanco). */
  primario: '#2D68FF',
  onPrimario: '#FFFFFF',
  barraActivo: '#2F6BFF',
  barraInactivo: '#57627D',
  pastilla: 'rgba(47, 107, 255, 0.12)',
  hojaAcierto: '#E6F6EE',
  onHojaAcierto: '#107A4C',
  senalInicio: '#10265C',
  senalMedio: '#2F6BFF',
  senalFin: '#BFD2FF',
  portadaInicio: '#E8F0FF',
  portadaFin: '#DCE7FE',
} as const;

/** Tema claro: las barras del sistema van con íconos oscuros. */
export const tema = { claro: true } as const;

export type WorldId = keyof typeof color.world;
