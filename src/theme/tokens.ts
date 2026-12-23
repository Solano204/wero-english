/**
 * Tokens de diseño derivados de la paleta (`paleta.ts`): luz, vidrio, espacios (rejilla de 4pt),
 * radios, sombras azuladas suaves, tipografía y medidas. Ningún componente define colores ni medidas propias.
 */
import { color } from './paleta';

/** Acentos exactos del INDICE.md permitidos solo donde se indica (lenguaje fuerte y destructivas/tachados). */
export const acento = {
  ambar: '#C9872A',
  terracota: '#B5563F',
} as const;

/** rgba() de un hex de `color`, para derivar transparencias y bordes de la paleta activa. */
function conAlfa(hex: string, alfa: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
}

/**
 * Fondo de pantalla claro: #F8FAFF arriba hacia #EDF3FF abajo (dentro de la misma familia #F5F8FF).
 * Mantiene contraste sutil para que las tarjetas de vidrio escarchado destaquen.
 */
export const FONDO: [string, string] = [color.bgAlto, color.bgFin];

/** Desvanecido del borde derecho de una fila que scrollea sobre el fondo de `Screen`. */
export const desvaneceDerecha: [string, string] = [conAlfa(color.bgAlto, 0), color.bgAlto];

/** Dirección de la luz ambiental (arriba izquierda). */
export const sol = {
  start: { x: 0, y: 0 },
  end: { x: 0.9, y: 1 },
} as const;

/**
 * Borde de vidrio escarchado de 1px: blanco luminoso arriba-izquierda (INDICE.md)
 * con un matiz azulado sutil en la esquina opuesta.
 */
export const filoLuz: [string, string, string] = [
  'rgba(255, 255, 255, 0.96)',
  'rgba(255, 255, 255, 0.72)',
  conAlfa(color.primario, 0.14),
];

/** Filo teñido de veredicto, para bandas de acierto/fallo. */
export const filoOk: [string, string, string] = [
  'rgba(255, 255, 255, 0.90)',
  conAlfa(color.correct, 0.14),
  conAlfa(color.correct, 0.30),
];
export const filoWrong: [string, string, string] = [
  'rgba(255, 255, 255, 0.90)',
  conAlfa(acento.ambar, 0.14),
  conAlfa(acento.ambar, 0.30),
];

/**
 * Las piezas de Dulces: contenido de juego, no marca (Okabe-Ito).
 * `check-dulces.mjs` lee este bloque con una expresión regular literal:
 * conservar exactamente una línea por tinte.
 */
export const pieza = {
  brillo: 'rgba(255, 255, 255, 0.26)',
  brilloFin: 'rgba(255, 255, 255, 0)',
  tintes: [
    { claro: '#F2EB87', medio: '#F0E442', oscuro: '#D9CC11', simbolo: '#555007' },
    { claro: '#FAC142', medio: '#F5A900', oscuro: '#AE7800', simbolo: '#4A3300' },
    { claro: '#93CDEE', medio: '#50B2E9', oscuro: '#1B93D7', simbolo: '#0A3953' },
    { claro: '#06D79F', medio: '#00956D', oscuro: '#004E39', simbolo: '#002D21' },
    { claro: '#DFB4CB', medio: '#CE7DA9', oscuro: '#BA4987', simbolo: '#481B34' },
    { claro: '#069AED', medio: '#006EAC', oscuro: '#004065', simbolo: '#002134' },
  ],
} as const;

/** Resplandor del piso de Caída. */
export const resplandorPiso: [string, string] = [conAlfa(color.primario, 0), conAlfa(color.primario, 0.28)];

/** Halo azulado muy suave en la esquina superior izquierda de `Screen`. */
export const resplandorSol: [string, string, string] = [
  conAlfa(color.primario, 0.08),
  conAlfa(color.primario, 0.02),
  conAlfa(color.primario, 0),
];

/** Señal. Degradado dentro del mismo tono azul (COLOR-2). */
export const senal: [string, string, string] = [color.senalInicio, color.senalMedio, color.senalFin];

/** Reflejo que cruza el botón principal. */
export const reflejo: [string, string, string] = [
  'rgba(255, 255, 255, 0)',
  'rgba(255, 255, 255, 0.42)',
  'rgba(255, 255, 255, 0)',
];

/** Brillo del esqueleto de carga sobre fondo claro. */
export const brilloEsqueleto: [string, string, string] = [
  conAlfa(color.primario, 0),
  conAlfa(color.primario, 0.08),
  conAlfa(color.primario, 0),
];

/** Degradado neutro de portadas sin imagen. */
export const gradiente: Record<string, [string, string]> = {
  neutro: [color.portadaInicio, color.portadaFin],
};

/** Rejilla estricta de 4pt. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  /** La línea de luz de 1 px del vidrio (el filo de la tarjeta), no un espaciado: queda fuera de la rejilla de 4. */
  filo: 1,
} as const;

export const seccion = {
  entre: space.lg,
  tituloAbajo: space.sm,
  escalaAbajo: space.md,
} as const;

export const radius = {
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
  /** Solo partículas (confeti, trozos de un acierto): de 8 a 12 dp, un `sm` las volvería bolitas. */
  mota: 2,
} as const;

/** Área táctil mínima de un botón circular de icono: nunca menos de 48 dp. */
export const iconoRedondo = {
  sm: 48,
  md: 48,
  lg: 52,
} as const;

/** Tamaño del círculo visual dentro del área táctil. */
export const iconoVisual = {
  sm: 36,
  md: 44,
  lg: 52,
} as const;

/**
 * Sombras azuladas suaves para el tema claro (INDICE.md).
 */
export const shadow = {
  none: {
    shadowColor: 'transparent',
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  soft: {
    shadowColor: color.shadow,
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  card: {
    shadowColor: color.shadow,
    shadowOpacity: 0.09,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  raised: {
    shadowColor: color.shadow,
    shadowOpacity: 0.14,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
} as const;

/** Intensidad del desenfoque (expo-blur) para tarjetas y barras de vidrio escarchado. */
export const blur = {
  suave: 24,
  medio: 36,
  fuerte: 56,
} as const;

export const depth = {
  sm: 2,
  md: 3,
  lg: 4,
} as const;

export const font = {
  size: {
    xs: 12,
    sm: 13,
    md: 16,
    lg: 18,
    xl: 22,
    xxl: 28,
    display: 34,
    /** El nombre de la app en el arranque. */
    marca: 44,
    /** La cifra grande del final de un juego. */
    marcador: 68,
  },
  /**
   * Dos pesos visuales principales: bold/semibold para títulos (`display`, `heading`),
   * regular para cuerpo (`body`), semibold para etiquetas/énfasis (`bodyStrong`) y
   * Charis SIL para IPA.
   */
  family: {
    display: 'BricolageGrotesque-Bold',
    heading: 'BricolageGrotesque-SemiBold',
    body: 'InstrumentSans-Regular',
    bodyStrong: 'InstrumentSans-SemiBold',
    ipa: 'CharisSIL',
  },
} as const;

/**
 * Lineamientos de marca de Google Sign-In (variante clara para el tema claro).
 */
export const marcaGoogle = {
  fondo: '#FFFFFF',
  borde: '#747775',
  texto: '#1F1F1F',
  azul: '#4285F4',
  verde: '#34A853',
  amarillo: '#FBBC05',
  rojo: '#EA4335',
  fuente: 'sans-serif-medium',
} as const;

export const layout = {
  tapMin: 48,
  cardMaxWidth: 520,
  /** Margen lateral generoso sobre rejilla de 4pt (24 dp). */
  screenPad: space.xl,
  adBar: 56,
  filaModo: 56,
} as const;

export const aurora = { opacidadMax: 0.12, paralaje: 8, resolucion: 0.25 } as const;
export const grano = { opacidad: 0.02 } as const;
export const tarjeta = { heroe: 180, compacta: 150, portadaHeroe: 96, portadaCompacta: 64 } as const;
export const anillo = { hoy: 88, reto: 56, trazo: 8, trazoReto: 6 } as const;
export const medidor = { segmento: 4, separacion: 2, alto: 28 } as const;
export const inclinacion = { maxGrados: 6, perspectiva: 800 } as const;
