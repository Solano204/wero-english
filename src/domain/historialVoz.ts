import { textoVisible, type ErrorVoz, type LineaVoz } from './transcripcionVoz';

/**
 * The voice conversations kept on the phone: only their text and corrections, never audio. They stay readable when
 * there are no minutes left, and go away with the account.
 */
export interface ConversacionVoz {
  /** When it started (ms). It is also its identity: saving the same conversation again replaces it. */
  inicio: number;
  lineas: LineaVoz[];
  /** How long it lasted. Missing in the ones kept before 25 dec 2026. */
  segundos?: number;
  /** The word it was opened to practice. Missing in free talk. */
  palabra?: string;
}

/** How many conversations are kept. The oldest go first. */
export const MAX_CONVERSACIONES_VOZ = 20;

/** A conversation is worth keeping only if something was actually said. */
export const tieneAlgo = (lineas: readonly LineaVoz[]): boolean => lineas.some((l) => textoVisible(l) !== '');

/** Saves (or replaces) this conversation, newest last, keeping only the most recent ones. Empty ones are not kept. */
export function conConversacion(historial: readonly ConversacionVoz[], conversacion: ConversacionVoz): ConversacionVoz[] {
  const otras = historial.filter((c) => c.inicio !== conversacion.inicio);
  if (!tieneAlgo(conversacion.lineas)) return otras;
  const cerradas = conversacion.lineas.filter((l) => textoVisible(l) !== '').map((l) => ({ ...l, cerrada: true }));
  return [...otras, { ...conversacion, lineas: cerradas }].sort((a, b) => a.inicio - b.inicio).slice(-MAX_CONVERSACIONES_VOZ);
}

export type ItemVoz =
  | { clave: string; tipo: 'fecha'; inicio: number }
  | { clave: string; tipo: 'linea'; linea: LineaVoz; /** On Wero's lines: what the corrector found in what the person had just said. */ respondeA?: ErrorVoz[]; /** Said in «Practica una palabra». Missing: free talk. */ enPalabra?: true };

/**
 * Everything the screen lists, oldest first: each kept conversation under its date, then the one going on now. The
 * conversation going on is never shown twice, even if it was already saved.
 */
export function itemsDeVoz(historial: readonly ConversacionVoz[], actual: ConversacionVoz | null): ItemVoz[] {
  const todas = [...historial.filter((c) => c.inicio !== actual?.inicio), ...(actual && tieneAlgo(actual.lineas) ? [actual] : [])];
  return todas.flatMap((c) => {
    let pendiente: ErrorVoz[] | undefined;
    const lineas = c.lineas.filter((l) => textoVisible(l) !== '').map((linea): ItemVoz => {
      if (linea.quien === 'tu') {
        pendiente = linea.errores && linea.errores.length > 0 ? linea.errores : undefined;
        return { clave: `${c.inicio}:${linea.id}`, tipo: 'linea', linea };
      }
      const respondeA = pendiente;
      pendiente = undefined;
      return { clave: `${c.inicio}:${linea.id}`, tipo: 'linea', linea, respondeA, ...(c.palabra ? { enPalabra: true as const } : {}) };
    });
    return lineas.length === 0 ? [] : [{ clave: `fecha:${c.inicio}`, tipo: 'fecha' as const, inicio: c.inicio }, ...lineas];
  });
}

const esLinea = (v: unknown): v is LineaVoz => {
  const l = v as Partial<LineaVoz> | null;
  return !!l && typeof l.id === 'number' && (l.quien === 'tu' || l.quien === 'wero') && typeof l.texto === 'string';
};

/** What was read back from the phone, trusting nothing: anything that is not a conversation is dropped. */
export function historialValido(crudo: unknown): ConversacionVoz[] {
  if (!Array.isArray(crudo)) return [];
  return crudo
    .filter((c): c is ConversacionVoz => !!c && typeof (c as ConversacionVoz).inicio === 'number' && Array.isArray((c as ConversacionVoz).lineas))
    .map((c) => ({
      inicio: c.inicio,
      lineas: c.lineas.filter(esLinea),
      ...(typeof c.segundos === 'number' && c.segundos >= 0 ? { segundos: c.segundos } : {}),
      ...(typeof c.palabra === 'string' && c.palabra !== '' ? { palabra: c.palabra } : {}),
    }))
    .filter((c) => tieneAlgo(c.lineas));
}
