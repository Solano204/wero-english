/**
 * What was said in a voice conversation, as text: what the model heard from the person and what Wero answered. The
 * text arrives in small pieces while each one speaks; here the pieces become the lines the screen draws.
 */
export type Hablante = 'tu' | 'wero';

/** A mistake, or a better way to say something that was fine. */
export type ClaseError = 'error' | 'sugerencia';

/**
 * One thing the corrector found in a sentence the person said. It comes as data from the Worker, which has a text
 * model review each whole sentence: never guessed from the text on the phone.
 */
export interface ErrorVoz {
  clase: ClaseError;
  /** The exact words the person said. */
  dijo: string;
  /** What should go in place of those words. */
  correcto: string;
  /** Why, in one line of Spanish. */
  porque: string;
}

export interface LineaVoz {
  id: number;
  quien: Hablante;
  texto: string;
  /** The turn ended: the next piece from the same speaker starts a new line. */
  cerrada: boolean;
  /** Only on the person's lines: which of their turns this is (1, 2, 3…), counted the same way the Worker does. */
  turno?: number;
  /** Only on the person's lines, once the corrector reviewed them: what it found. Empty: it was fine. */
  errores?: ErrorVoz[];
  /** Only on the person's lines: the Worker tried to review it and could not. */
  sinRevisar?: boolean;
  /** Only on Wero's lines: the same in Spanish, once the Worker translated it. */
  es?: string;
  /** Only on Wero's lines: it was cut off before finishing (the model heard someone speak over it). */
  interrumpida?: boolean;
}

/** How many lines are kept. A long conversation drops its oldest ones, never the newest. */
export const MAX_LINEAS_VOZ = 200;

/** Adds a piece of text: it continues the last line when the same speaker is still talking, or starts a new one. */
export function agregarTexto(lineas: readonly LineaVoz[], quien: Hablante, pieza: string): LineaVoz[] {
  if (pieza === '') return [...lineas];
  const ultima = lineas[lineas.length - 1];
  if (ultima && ultima.quien === quien && !ultima.cerrada) {
    return [...lineas.slice(0, -1), { ...ultima, texto: ultima.texto + pieza }];
  }
  const base = { id: (ultima?.id ?? 0) + 1, quien, texto: pieza.replace(/^\s+/, ''), cerrada: false };
  const turnoAnterior = lineas.findLast((l) => l.quien === 'tu')?.turno ?? 0;
  const nueva: LineaVoz = quien === 'tu' ? { ...base, turno: turnoAnterior + 1 } : base;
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

/** What the screen shows for a line: trimmed, and nothing at all for a line that is only spaces. */
export const textoVisible = (l: LineaVoz): string => l.texto.replace(/\s+/g, ' ').trim();

const ES_DE_PALABRA = /[A-Za-z0-9À-ÿ'’]/;
const dePalabra = (c: string | undefined): boolean => c !== undefined && ES_DE_PALABRA.test(c);

/** Where `buscado` appears in `texto` as whole words, ignoring case. -1: it does not ("go" is not inside "going"). */
export function posicionDe(texto: string, buscado: string): number {
  const aguja = buscado.trim().toLowerCase();
  if (aguja === '') return -1;
  const bajo = texto.toLowerCase();
  for (let i = bajo.indexOf(aguja); i >= 0; i = bajo.indexOf(aguja, i + 1)) {
    const entera = !(dePalabra(aguja[0]) && dePalabra(bajo[i - 1])) && !(dePalabra(aguja[aguja.length - 1]) && dePalabra(bajo[i + aguja.length]));
    if (entera) return i;
  }
  return -1;
}

const esTurno = (l: LineaVoz, turno: number, dijo: string): boolean => l.quien === 'tu' && l.turno === turno && textoVisible(l) === dijo;

/**
 * The corrector's review of one turn goes to the line of exactly that turn, and only if that line still says what was
 * reviewed: a note must never land on another sentence (it did on 24 dec 2026). Mistakes whose words are not in the
 * line are dropped. If the turn is not there, nothing changes.
 */
export function anotarRevision(lineas: readonly LineaVoz[], turno: number, dijo: string, errores: readonly ErrorVoz[]): LineaVoz[] {
  const suyos = errores.filter((e) => posicionDe(dijo, e.dijo) >= 0);
  return lineas.map((l) => (esTurno(l, turno, dijo) ? { ...l, errores: suyos } : l));
}

/** That turn could not be reviewed: its line says so, with the same care as a review. */
export const anotarSinRevisar = (lineas: readonly LineaVoz[], turno: number, dijo: string): LineaVoz[] =>
  lineas.map((l) => (esTurno(l, turno, dijo) ? { ...l, sinRevisar: true } : l));

/**
 * The translation goes to the line of Wero's that says exactly what was translated; the newest, if it said it twice.
 * If none says it, nothing changes.
 */
export function anotarTraduccion(lineas: readonly LineaVoz[], dijo: string, es: string): LineaVoz[] {
  const i = lineas.findLastIndex((l) => l.quien === 'wero' && textoVisible(l) === dijo);
  return i < 0 ? [...lineas] : lineas.map((l, k) => (k === i ? { ...l, es } : l));
}

export interface Tramo {
  texto: string;
  /** Set on the pieces a mistake is about. */
  clase?: ClaseError;
  /** Only in Wero's answer: what the person had said where Wero now says the right form. */
  antes?: string;
}

/** Splits `texto` around the first whole-word appearance of each `buscado`. What is not found is simply not marked. */
function partir(texto: string, marcas: readonly { buscado: string; clase: ClaseError; antes?: string }[]): Tramo[] {
  const halladas = marcas
    .map((m) => ({ ...m, i: posicionDe(texto, m.buscado), largo: m.buscado.trim().length }))
    .filter((m) => m.i >= 0)
    .sort((a, b) => a.i - b.i);
  const tramos: Tramo[] = [];
  let desde = 0;
  for (const m of halladas) {
    if (m.i < desde) continue;
    if (m.i > desde) tramos.push({ texto: texto.slice(desde, m.i) });
    tramos.push({ texto: texto.slice(m.i, m.i + m.largo), clase: m.clase, ...(m.antes ? { antes: m.antes } : {}) });
    desde = m.i + m.largo;
  }
  if (desde < texto.length) tramos.push({ texto: texto.slice(desde) });
  return tramos;
}

/** The person's line, with only the wrong words set apart: never the whole sentence. */
export const tramosDeErrores = (texto: string, errores: readonly ErrorVoz[]): Tramo[] => partir(texto, errores.map((e) => ({ buscado: e.dijo, clase: e.clase })));

/**
 * Wero's answer to a line that had mistakes: wherever Wero says a right form, what the person had said goes before it
 * ("doesn't" → "DON'T"). Only where the right form really appears in the answer.
 */
export const tramosDeRespuesta = (texto: string, errores: readonly ErrorVoz[]): Tramo[] =>
  partir(texto, errores.map((e) => ({ buscado: e.correcto, clase: e.clase, antes: e.dijo })));
