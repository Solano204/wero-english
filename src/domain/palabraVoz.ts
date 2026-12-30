import type { ConversacionVoz } from './historialVoz';

/** «Practica una palabra»: qué se puede practicar, la lista «Mis difíciles» y lo que se le sugiere a la persona. */

/** Lo más largo que se puede practicar (caracteres). El mismo número que palabraMax en el Worker. */
export const PALABRA_MAX = 40;

/** Letters of any language, spaces, apostrophes and hyphens: the same rule the Worker applies. */
const PERMITIDA = /^(?=.*\p{L})[\p{L}\p{M}' -]+$/u;
const AINT = /\bain'?t\b/i;

/** The word or short phrase, tidied up (without its final punctuation). Null: it cannot be practiced. */
export function palabraLimpia(texto: string): string | null {
  const p = texto.normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').replace(/^[\s¿¡"“]+|[\s.,;:!?…"”]+$/g, '');
  return p.length <= PALABRA_MAX && PERMITIDA.test(p) ? p : null;
}

const misma = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** Cuántas caben en «Mis difíciles»: al pasarse se van las más viejas. */
export const MAX_DIFICILES = 100;

/** Newest first; one already there moves up instead of repeating. */
export const agregarDificil = (lista: readonly string[], palabra: string): string[] => [palabra, ...quitarDificil(lista, palabra)].slice(0, MAX_DIFICILES);
export const quitarDificil = (lista: readonly string[], palabra: string): string[] => lista.filter((p) => !misma(p, palabra));

/** What was read back from the phone, trusting nothing. */
export function dificilesValidas(crudo: unknown): string[] {
  const textos = Array.isArray(crudo) ? crudo.filter((v): v is string => typeof v === 'string') : [];
  return textos.map(palabraLimpia).filter((p): p is string => p !== null).slice(0, MAX_DIFICILES);
}

const MAX_SUGERENCIAS = 5;
const PALABRAS_SUGERIDA = 4;

/** «You my brother»: the verb is missing. Conversations kept from before the Worker's guard still carry corrections like it. */
const SIN_VERBO = /^(?:(?:and|but|because) )?(?:I|you|we|they|he|she|it) (?:my|your|his|her|our|their|the|an?) /i;

/** 29 dec 2026, 20:09 in Monterrey: Worker 520c098c was already deployed. Before it, Wero guessed what it had not understood («like an arco» → «like a dog»). */
export const CORRECTOR_CONFIABLE_DESDE = Date.UTC(2026, 11, 30, 2, 9);

/** The conversations whose corrections can be suggested. The older ones are still readable in the history. */
export const conCorrectorConfiable = (historial: readonly ConversacionVoz[]): ConversacionVoz[] => historial.filter((c) => c.inicio >= CORRECTOR_CONFIABLE_DESDE);

/**
 * What Wero corrected in the last conversations, newest first, that is short enough and not in the list yet. Never what
 * the person said and was marked wrong, nor a correction that is wrong itself.
 */
export function sugerencias(historial: readonly ConversacionVoz[], lista: readonly string[]): string[] {
  const errores = [...historial]
    .sort((a, b) => b.inicio - a.inicio)
    .flatMap((c) => c.lineas.flatMap((l) => (l.errores ?? []).filter((e) => e.clase === 'error')));
  const malDichas = new Set(errores.map((e) => palabraLimpia(e.dijo)?.toLowerCase()));
  const corregidas = errores.map((e) => palabraLimpia(e.correcto)).filter((p) => p !== null && !SIN_VERBO.test(p) && !malDichas.has(p.toLowerCase()));
  const elegidas = corregidas.reduce<string[]>(
    (s, p) => (p === null || p.split(' ').length > PALABRAS_SUGERIDA || [...s, ...lista].some((x) => misma(x, p)) ? s : [...s, p]),
    []
  );
  return elegidas.slice(0, MAX_SUGERENCIAS);
}

/** «Al azar» never gives again one of the last this many of the account. */
export const SIN_REPETIR = 20;
/** New ones between two of review (already seen, not mastered). */
const NUEVAS_POR_REPASO = 2;

export interface AlAzar {
  frase: string;
  repaso: boolean;
}

/** Whether the next one is of review, by the last ones given (oldest first). */
export const tocaRepaso = (ultimas: readonly AlAzar[]): boolean =>
  ultimas.length >= NUEVAS_POR_REPASO && !ultimas.slice(-NUEVAS_POR_REPASO).some((u) => u.repaso);

/** The first of these phrases that can be practiced, is not the one already written and is not among the last ones. */
export function elegirAlAzar(filas: readonly { phrase: string; repaso: number }[], actual: string, ultimas: readonly AlAzar[]): AlAzar | null {
  const vistas = [actual.trim(), ...ultimas.map((u) => u.frase)];
  for (const f of filas) {
    const frase = palabraLimpia(f.phrase);
    if (frase !== null && !AINT.test(frase) && !vistas.some((v) => misma(v, frase))) return { frase, repaso: f.repaso === 1 };
  }
  return null;
}

export const conUltima = (ultimas: readonly AlAzar[], nueva: AlAzar): AlAzar[] => [...ultimas, nueva].slice(-SIN_REPETIR);

/** What was read back from the phone, trusting nothing. */
export function ultimasValidas(crudo: unknown): AlAzar[] {
  const validas = Array.isArray(crudo) ? crudo.filter((u): u is AlAzar => typeof u?.frase === 'string' && typeof u?.repaso === 'boolean') : [];
  return validas.slice(-SIN_REPETIR);
}
