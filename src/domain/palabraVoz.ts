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

/** What Wero corrected in the last conversations, newest first, that is short enough and not in the list yet. */
export function sugerencias(historial: readonly ConversacionVoz[], lista: readonly string[]): string[] {
  const corregidas = [...historial]
    .sort((a, b) => b.inicio - a.inicio)
    .flatMap((c) => c.lineas.flatMap((l) => (l.errores ?? []).filter((e) => e.clase === 'error').map((e) => palabraLimpia(e.correcto))));
  const elegidas = corregidas.reduce<string[]>(
    (s, p) => (p === null || p.split(' ').length > PALABRAS_SUGERIDA || [...s, ...lista].some((x) => misma(x, p)) ? s : [...s, p]),
    []
  );
  return elegidas.slice(0, MAX_SUGERENCIAS);
}

/** The first of these phrases of the vocabulary that can be practiced and is not the one already chosen. */
export function primeraPracticable(frases: readonly string[], actual: string): string | null {
  return frases.map(palabraLimpia).find((p) => p !== null && !AINT.test(p) && !misma(p, actual.trim())) ?? null;
}
