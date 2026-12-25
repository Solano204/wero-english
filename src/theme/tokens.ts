/**
 * Tokens de diseño derivados de la paleta (`paleta.ts`): espacios (rejilla de 4), radios, tipografía (Figtree), sombra y
 * medidas. Ningún componente define colores ni medidas propias. Origen: diseno/wero-diseno/tokens-y-componentes.py.
 */
import { color } from './paleta';

/** Ámbar de avisos y rojo de tachados y acciones destructivas. */
export const acento = {
  ambar: '#B45309',
  terracota: '#B42318',
} as const;

/** rgba() de un hex de `color`, para derivar transparencias y bordes de la paleta activa. */
function conAlfa(hex: string, alfa: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
}

/** El fondo de pantalla es plano: el degradado queda para quien dibuja sobre él. */
export const FONDO: [string, string] = [color.bgAlto, color.bgFin];

/** Desvanecido del borde derecho de una fila que scrollea sobre el fondo de `Screen`. */
export const desvaneceDerecha: [string, string] = [conAlfa(color.bgAlto, 0), color.bgAlto];

/** Dirección de la luz ambiental (arriba izquierda). */
export const sol = {
  start: { x: 0, y: 0 },
  end: { x: 0.9, y: 1 },
} as const;

/** El canto de 1 px de una superficie: blanco, porque las tarjetas son planas. */
export const filoLuz: [string, string, string] = [color.filo, color.filo, color.filo];

/** Filo teñido de veredicto, para bandas de acierto/fallo. */
export const filoOk: [string, string, string] = [
  color.filo,
  conAlfa(color.correct, 0.14),
  conAlfa(color.correct, 0.30),
];
export const filoWrong: [string, string, string] = [
  color.filo,
  conAlfa(color.wrong, 0.14),
  conAlfa(color.wrong, 0.30),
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
  /** Tarjetas. */
  lg: 20,
  /** Hojas que suben desde abajo. */
  xl: 28,
  pill: 999,
  /** Solo partículas (confeti, trozos de un acierto): de 8 a 12 dp, un `sm` las volvería bolitas. */
  mota: 2,
} as const;

/** Área táctil mínima de un botón circular de icono: nunca menos de 48 dp. */
export const iconoRedondo = {
  xs: 48,
  sm: 48,
  md: 48,
  lg: 52,
} as const;

/** Tamaño del círculo visual dentro del área táctil. */
export const iconoVisual = {
  xs: 36,
  sm: 44,
  md: 44,
  lg: 52,
} as const;

const SIN_SOMBRA = {
  shadowColor: 'transparent',
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
} as const;

/** Las tarjetas y los botones son planos. Solo lleva sombra lo que flota sobre el contenido: la barra y las hojas. */
export const shadow = {
  none: SIN_SOMBRA,
  soft: SIN_SOMBRA,
  card: SIN_SOMBRA,
  raised: {
    shadowColor: color.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
} as const;

/** Intensidad del desenfoque (expo-blur, solo iOS). */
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
    /** Etiquetas de la barra de pestañas y de la gráfica. */
    mini: 11,
    xs: 12,
    sm: 13,
    /** Cuerpo de una tarjeta y botones compactos. */
    nota: 14,
    /** Título de fila y subtítulo de pantalla. */
    fila: 15,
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
  /** Figtree: 800 para títulos, 700 para filas, chips y etiquetas, 400 para el cuerpo. Charis SIL solo para IPA. */
  family: {
    display: 'Figtree-ExtraBold',
    heading: 'Figtree-ExtraBold',
    body: 'Figtree-Regular',
    bodyStrong: 'Figtree-Bold',
    /** Apoyos cortos: la unidad junto a una cifra. */
    bodySemi: 'Figtree-SemiBold',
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
  /** Margen lateral de toda pantalla. */
  screenPad: space.lg,
  boton: 52,
  chip: 36,
  etiqueta: 22,
  /** Cuadro del ícono de una fila. */
  ficha: 40,
  adBar: 56,
  filaModo: 56,
} as const;

export const aurora = { opacidadMax: 0.12, paralaje: 8, resolucion: 0.25 } as const;
export const grano = { opacidad: 0.02 } as const;
export const tarjeta = { heroe: 180, compacta: 150, portadaHeroe: 96, portadaCompacta: 64 } as const;
export const anillo = { hoy: 88, reto: 56, trazo: 8, trazoReto: 6 } as const;
export const medidor = { segmento: 4, separacion: 2, alto: 28 } as const;
export const inclinacion = { maxGrados: 6, perspectiva: 800 } as const;
