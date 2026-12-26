import { MESES, dayKey, daysBetween } from '@/domain/fechas';
import { normalizeAnswer } from '@/domain/texto';
import type { Entry, ErrorCard } from '@/types';
import type { BorradorNota, Nota, OrigenNota, TipoNota, TipoOrigen } from '@/types/notas';

/** Lo puro de Mis notas: qué tipo le toca, qué se filtra, cómo se busca y las marcas de negrita y lista. */

export type FiltroNotas = TipoNota | 'todas';

export const NOMBRE_TIPO: Readonly<Record<TipoNota, string>> = { apunte: 'Apunte', frase: 'Frase', regla: 'Regla', clip: 'Clip' };

export const FILTROS_NOTAS: readonly { id: FiltroNotas; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'apunte', label: 'Apuntes' },
  { id: 'frase', label: 'Frases' },
  { id: 'regla', label: 'Reglas' },
  { id: 'clip', label: 'Clips' },
];

export const ETIQUETAS = ['Gramática', 'Expresiones', 'Pronunciación', 'Para el trabajo', 'Repasar'] as const;

const TIPO_DE_ORIGEN: Readonly<Record<TipoOrigen, TipoNota>> = { frase: 'frase', clip: 'clip', tema: 'regla', error: 'regla' };

/** El tipo con el que nace: en blanco es un apunte, aunque después se vincule con algo. */
export const tipoDeNota = (origen: OrigenNota | null): TipoNota => (origen ? TIPO_DE_ORIGEN[origen.tipo] : 'apunte');

/**
 * ¿Hay algo que guardar? Una frase, una línea de clip o un error valen solos, sin escribir nada. Un tema no: su
 * contenido ya está en Gramática, así que pide título o texto.
 */
export function tieneContenido({ titulo, texto, origen }: BorradorNota): boolean {
  if (titulo.trim() !== '' || texto.trim() !== '') return true;
  return origen !== null && origen.tipo !== 'tema';
}

export const mismoBorrador = (a: BorradorNota, b: BorradorNota): boolean =>
  JSON.stringify([a.titulo, a.texto, a.etiquetas, a.origen]) === JSON.stringify([b.titulo, b.texto, b.etiquetas, b.origen]);

/** Las del filtro que tienen lo buscado en el título, el texto, las etiquetas o la frase de donde salen. */
export function filtrarNotas(notas: readonly Nota[], filtro: FiltroNotas, consulta: string): Nota[] {
  const q = normalizeAnswer(consulta);
  return notas.filter((n) => {
    if (filtro !== 'todas' && n.tipo !== filtro) return false;
    if (!q) return true;
    return [n.titulo, n.texto, ...n.etiquetas, n.origen?.en ?? '', n.origen?.es ?? ''].some((t) => normalizeAnswer(t).includes(q));
  });
}

/* ---------- de dónde sale ---------- */

/** Sin `id` si la frase no es del catálogo (una de una conversación con Wero). */
export const origenDeFrase = (e: Pick<Entry, 'phrase' | 'spanish_main'> & { id?: number }): OrigenNota => ({
  tipo: 'frase',
  id: e.id === undefined ? null : String(e.id),
  en: e.phrase,
  es: e.spanish_main,
});

export const origenDeError = (e: Pick<ErrorCard, 'id' | 'lo_correcto' | 'lo_que_dices'>): OrigenNota => ({
  tipo: 'error',
  id: e.id,
  en: e.lo_correcto,
  es: `En vez de «${e.lo_que_dices}»`,
});

export const origenDeTema = (t: { id: string; titulo: string }): OrigenNota => ({ tipo: 'tema', id: t.id, en: t.titulo, es: '' });

/** `linea` va desde 1, como en el avance de los clips. */
export const origenDeLinea = (clipId: string, linea: number, { en, es }: { en: string; es: string }): OrigenNota => ({
  tipo: 'clip',
  id: clipId,
  linea,
  en,
  es,
});

const NOMBRE_ORIGEN: Readonly<Record<TipoOrigen, string>> = { frase: 'Frase', clip: 'Clip', tema: 'Gramática', error: 'Errores que te delatan' };

/** «Clip, línea 3», «Gramática»… */
export const nombreDeOrigen = ({ tipo, linea }: OrigenNota): string =>
  linea === undefined ? NOMBRE_ORIGEN[tipo] : `${NOMBRE_ORIGEN[tipo]}, línea ${linea}`;

export const borradorVacio = (origen: OrigenNota | null = null): BorradorNota => ({ titulo: '', texto: '', etiquetas: [], origen });

/** El título del tema de ahora: las notas que venían de Gramática solo guardaban el id. */
export function conTituloDeTema<T extends BorradorNota>(nota: T, titulos: ReadonlyMap<string, string>): T {
  const { origen } = nota;
  if (origen?.tipo !== 'tema' || origen.id === null) return nota;
  return { ...nota, origen: { ...origen, en: titulos.get(origen.id) ?? origen.en } };
}

/* ---------- marcas ---------- */

export interface Seleccion {
  start: number;
  end: number;
}

export interface Edicion {
  texto: string;
  seleccion: Seleccion;
}

const NEGRITA = '**';
const VINETA = '• ';

/** Pone `**` alrededor de lo seleccionado; sin selección, deja el cursor entre las dos marcas. */
export function ponerNegrita(texto: string, { start, end }: Seleccion): Edicion {
  const dentro = texto.slice(start, end);
  const desde = start + NEGRITA.length;
  return {
    texto: `${texto.slice(0, start)}${NEGRITA}${dentro}${NEGRITA}${texto.slice(end)}`,
    seleccion: { start: desde, end: desde + dentro.length },
  };
}

/** Pone una viñeta en cada renglón que toca la selección, o la quita si ya todos la tenían. */
export function alternarLista(texto: string, { start, end }: Seleccion): Edicion {
  const inicio = start === 0 ? 0 : texto.lastIndexOf('\n', start - 1) + 1;
  const salto = texto.indexOf('\n', end);
  const fin = salto < 0 ? texto.length : salto;
  const renglones = texto.slice(inicio, fin).split('\n');
  const quitar = renglones.every((r) => r.startsWith(VINETA));
  const nuevo = renglones
    .map((r) => (quitar ? r.slice(VINETA.length) : r.startsWith(VINETA) ? r : `${VINETA}${r}`))
    .join('\n');
  const cursor = inicio + nuevo.length;
  return { texto: texto.slice(0, inicio) + nuevo + texto.slice(fin), seleccion: { start: cursor, end: cursor } };
}

/** Para la vista previa de la lista, donde no se pintan negritas. */
export const sinMarcas = (texto: string): string => texto.replace(/\*\*(.+?)\*\*/g, '$1');

/* ---------- fechas ---------- */

/** «Hoy», «Ayer», «22 dic» o, si es de otro año, «22 dic 2025». */
export function diaDeNota(ts: number, ahora = Date.now()): string {
  const dias = daysBetween(dayKey(ts), dayKey(ahora));
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  const d = new Date(ts);
  const base = `${d.getDate()} ${(MESES[d.getMonth()] ?? '').slice(0, 3)}`;
  return d.getFullYear() === new Date(ahora).getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** «Hoy, 9:02». */
export function fechaDeNota(ts: number, ahora = Date.now()): string {
  const d = new Date(ts);
  return `${diaDeNota(ts, ahora)}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
