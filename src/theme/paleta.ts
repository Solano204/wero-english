/**
 * Paleta del diseño nuevo (diseno/wero-diseno, 25 dic 2026): fondo azulado muy claro, tarjetas blancas planas, tinta
 * casi negra y un azul de marca. Verde, rojo y ámbar solo dicen estado.
 *
 * `textFaint` es más oscuro que el gris del diseño (#7A8199 daba 3.9:1): todo texto pasa 4.5:1 en cualquier superficie.
 */

export const color = {
  bg: '#F4F6FC',
  /** El fondo es plano: los dos extremos valen lo mismo que `bg`. */
  bgFin: '#F4F6FC',
  bgAlto: '#F4F6FC',
  /** Tarjetas, filas, campos y botones redondos. */
  surface: '#FFFFFF',
  /** Gris de separadores, etiquetas neutras y bloques apagados. */
  surfaceAlt: '#EEF1F8',
  /** Tinte de marca: fondo de íconos, píldora activa y carril de las barras. */
  surfaceHigh: '#E6ECFF',
  /** `surface` transparente para desvanecidos laterales. */
  surfaceSinAlfa: 'rgba(255, 255, 255, 0)',
  cardVidrio: '#FFFFFF',
  cardVidrioTranslucido: '#FFFFFF',

  text: '#141A2B',
  textMuted: '#4A5168',
  textFaint: '#5F667E',

  // Escala 50–900 de los neutros fríos (de claro a tinta).
  neutral50: '#F4F6FC',
  neutral100: '#EEF1F8',
  neutral200: '#DCE3F5',
  neutral300: '#B6BCD0',
  neutral400: '#8A90A6',
  neutral500: '#5F667E',
  neutral600: '#4A5168',
  neutral700: '#2F364B',
  neutral800: '#1F2538',
  neutral900: '#141A2B',

  border: '#DCE3F5',
  borderStrong: '#B9C8F7',
  /** Las tarjetas no llevan borde visible: blanco sobre blanco. Lo que sí lo lleva usa `border`. */
  bordeVidrio: '#FFFFFF',

  // Azul de marca: el mismo en rellenos y en texto. `accentDeep` va sobre el tinte.
  accent: '#2F5BEA',
  accentSoft: '#E6ECFF',
  accentDeep: '#1E40B8',
  accent50: '#F4F6FC',
  accent100: '#E6ECFF',
  accent200: '#B9C8F7',
  accent300: '#9DB5FF',
  accent400: '#5F82F0',
  accent500: '#2F5BEA',
  accent600: '#264DD1',
  accent700: '#1E40B8',
  accent800: '#19348F',
  accent900: '#141A2B',

  onAccent: '#FFFFFF',

  /** Superficie de contraste (p. ej. consola o badges de alto énfasis). */
  contraste: '#141A2B',
  onContraste: '#FFFFFF',
  contraste50: '#F4F6FC',
  contraste100: '#EEF1F8',
  contraste200: '#DCE3F5',
  contraste300: '#B6BCD0',
  contraste400: '#8A90A6',
  contraste500: '#5F667E',
  contraste600: '#4A5168',
  contraste700: '#2F364B',
  contraste800: '#1F2538',
  contraste900: '#141A2B',

  correct: '#0F7A45',
  correctSoft: '#EAF7EF',
  correctDeep: '#0B4D2C',
  /** Fallo: rojo, como en el diseño. */
  wrong: '#B42318',
  wrongSoft: '#FFE1E1',
  wrongDeep: '#5C1A14',

  /** Estrellas y logros. */
  star: '#8A5A00',
  starBrillo: '#E0A100',
  starFilo: '#E3D9B8',

  /** Avisos y por repasar. */
  riskWarn: '#9A3F0B',
  riskWarnSoft: '#FDE7D2',

  /** Tachados y acciones destructivas. */
  riskStrong: '#B42318',
  riskStrongSoft: '#FFE1E1',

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

  /** Velo oscuro detrás de una hoja. */
  velo: 'rgba(14, 17, 27, 0.94)',
  /** Filo blanco superior de una superficie. */
  filo: '#FFFFFF',

  correctFondo: '#EAF7EF',
  wrongFondo: '#FFE1E1',

  textSobrePortada: 'rgba(20, 26, 43, 0.14)',
  veloPortada: 'rgba(244, 246, 252, 0.45)',
  /** Carril vacío de ProgressBar sobre superficie clara. */
  trackFondo: '#E6ECFF',
  /** Velo del muro de desbloqueo sobre BlurView. */
  veloMuro: 'rgba(244, 246, 252, 0.78)',
  /** El muro sin desenfoque (Android): casi opaco, para que lo bloqueado no se lea a través. */
  veloMuroOpaco: 'rgba(244, 246, 252, 0.96)',
  /** Velo de la barra de pestañas flotante sobre BlurView. */
  veloBarra: '#FFFFFF',
  accentBorde: '#B9C8F7',
  biselSombra: 'rgba(20, 26, 43, 0.12)',
  /** Sombra de tinta, muy suave. */
  shadow: '#141A2B',
  notifAndroid: '#2F5BEA',

  // ── Bloques principales ──
  /** Relleno del botón principal (5.5:1 con blanco). */
  primario: '#2F5BEA',
  onPrimario: '#FFFFFF',
  barraActivo: '#2F5BEA',
  barraInactivo: '#5F667E',
  pastilla: '#E6ECFF',
  hojaAcierto: '#EAF7EF',
  onHojaAcierto: '#0F7A45',
  senalInicio: '#1E40B8',
  senalMedio: '#2F5BEA',
  senalFin: '#B9C8F7',
  portadaInicio: '#E6ECFF',
  portadaFin: '#E6ECFF',
} as const;

/**
 * Pares de fondo y texto para fichas de ícono, etiquetas y avisos. Todos pasan 4.5:1 (`check:componentes`).
 */
export const tono = {
  marca: { fondo: '#E6ECFF', texto: '#1E40B8' },
  ok: { fondo: '#EAF7EF', texto: '#0F7A45' },
  error: { fondo: '#FFE1E1', texto: '#B42318' },
  aviso: { fondo: '#FDE7D2', texto: '#9A3F0B' },
  sol: { fondo: '#FFF3D6', texto: '#8A5A00' },
  cian: { fondo: '#E3F4F8', texto: '#0B6478' },
  morado: { fondo: '#F6E6FF', texto: '#7A2FB0' },
  gris: { fondo: '#EEF1F8', texto: '#4A5168' },
  oscuro: { fondo: '#141A2B', texto: '#FFFFFF' },
} as const;

export type Tono = keyof typeof tono;

/** Tema claro: las barras del sistema van con íconos oscuros. */
export const tema = { claro: true } as const;

export type WorldId = keyof typeof color.world;
