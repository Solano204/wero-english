/**
 * What was said in a voice conversation, as text: what the model heard from the person and what Wero answered. The
 * text arrives in small pieces while each one speaks; here the pieces become the lines the screen draws.
 */
export type Hablante = 'tu' | 'wero';

export interface LineaVoz {
  id: number;
  quien: Hablante;
  texto: string;
  /** The turn ended: the next piece from the same speaker starts a new line. */
  cerrada: boolean;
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

/** What the screen shows for a line: trimmed, and nothing at all for a line that is only spaces. */
export const textoVisible = (l: LineaVoz): string => l.texto.replace(/\s+/g, ' ').trim();
