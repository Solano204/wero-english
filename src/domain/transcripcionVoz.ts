/**
 * What was said in a voice conversation, as text: what the model heard from the person and what Wero answered. The
 * text arrives in small pieces while each one speaks; here the pieces become the lines the screen draws.
 */
export type Hablante = 'tu' | 'wero';

/** How Wero judged what the person said: a mistake, a better way to say something that was fine, or just right. */
export type ClaseCorreccion = 'error' | 'sugerencia' | 'bien';

/** A correction as data, straight from the model: never guessed from the text. */
export interface Correccion {
  clase: ClaseCorreccion;
  /** The words the person said that the correction is about. Empty when the whole phrase was right. */
  dijo: string;
  /** The right (or better) way to say it. Empty when the phrase was right. */
  correcto: string;
}

export interface LineaVoz {
  id: number;
  quien: Hablante;
  texto: string;
  /** The turn ended: the next piece from the same speaker starts a new line. */
  cerrada: boolean;
  /** Only on the person's lines: what Wero said about them. */
  correccion?: Correccion;
  /** Only on Wero's lines: it was cut off before finishing (the model heard someone speak over it). */
  interrumpida?: boolean;
}

/** How many lines are kept. A long conversation drops its oldest ones, never the newest. */
export const MAX_LINEAS_VOZ = 60;

/** Adds a piece of text: it continues the last line when the same speaker is still talking, or starts a new one. */
export function agregarTexto(lineas: readonly LineaVoz[], quien: Hablante, pieza: string): LineaVoz[] {
  if (pieza === '') return [...lineas];
  const ultima = lineas[lineas.length - 1];
  if (ultima && ultima.quien === quien && !ultima.cerrada) {
    return [...lineas.slice(0, -1), { ...ultima, texto: ultima.texto + pieza }];
  }
  const nueva: LineaVoz = { id: (ultima?.id ?? 0) + 1, quien, texto: pieza.replace(/^\s+/, ''), cerrada: false };
  return [...lineas, nueva].slice(-MAX_LINEAS_VOZ);
}

/** The turn is over: whatever is said next starts on its own line. */
export function cerrarTurno(lineas: readonly LineaVoz[]): LineaVoz[] {
  return lineas.map((l) => (l.cerrada ? l : { ...l, cerrada: true }));
}

/** Wero was cut off: its line still open says so. Without one, nothing changes. */
export function marcarInterrumpida(lineas: readonly LineaVoz[]): LineaVoz[] {
  const i = lineas.findLastIndex((l) => l.quien === 'wero' && !l.cerrada);
  return i < 0 ? [...lineas] : lineas.map((l, k) => (k === i ? { ...l, interrumpida: true } : l));
}

/** The correction belongs to the last thing the person said. With nothing said yet, it has nowhere to go. */
export function anotarCorreccion(lineas: readonly LineaVoz[], correccion: Correccion): LineaVoz[] {
  const i = lineas.findLastIndex((l) => l.quien === 'tu');
  return i < 0 ? [...lineas] : lineas.map((l, k) => (k === i ? { ...l, correccion } : l));
}

/** What the screen shows for a line: trimmed, and nothing at all for a line that is only spaces. */
export const textoVisible = (l: LineaVoz): string => l.texto.replace(/\s+/g, ' ').trim();

export interface Tramo {
  texto: string;
  marcado: boolean;
}

/**
 * The text split so that `buscado` can be drawn differently wherever it appears (ignoring case). If it does not
 * appear, or there is nothing to look for, the whole text is one plain piece: nothing is highlighted by guessing.
 */
export function tramosDe(texto: string, buscado: string): Tramo[] {
  const aguja = buscado.trim().toLowerCase();
  if (aguja === '' || texto === '') return texto === '' ? [] : [{ texto, marcado: false }];
  const bajo = texto.toLowerCase();
  const tramos: Tramo[] = [];
  let desde = 0;
  for (let i = bajo.indexOf(aguja); i >= 0; i = bajo.indexOf(aguja, desde)) {
    if (i > desde) tramos.push({ texto: texto.slice(desde, i), marcado: false });
    tramos.push({ texto: texto.slice(i, i + aguja.length), marcado: true });
    desde = i + aguja.length;
  }
  if (desde < texto.length) tramos.push({ texto: texto.slice(desde), marcado: false });
  return tramos;
}
