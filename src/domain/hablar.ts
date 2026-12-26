import { MESES, dayKey, daysBetween } from '@/domain/fechas';
import { normalizeAnswer } from '@/domain/texto';
import type { Entry } from '@/types';

/** Lo que se necesita de una frase para decirla en voz alta. */
export type FraseHablar = Pick<Entry, 'phrase' | 'ipa' | 'spanish_main'> & {
  /** Solo las del catálogo: las de una conversación con Wero no tienen. */
  id?: number;
  audio_en: string | null;
};

const desnuda = (p: string): string => normalizeAnswer(p).replace(/[^a-z0-9]/g, '');

/** Cada palabra de la frase, y si el teléfono la entendió en su lugar (la secuencia común más larga entre las dos). */
export function palabrasOidas(oido: string, frase: string): { palabra: string; bien: boolean }[] {
  const palabras = frase.split(/\s+/).filter(Boolean);
  const a = palabras.map(desnuda);
  const b = oido.split(/\s+/).map(desnuda).filter(Boolean);
  const largo = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) largo[i]![j] = a[i] === b[j] ? 1 + largo[i + 1]![j + 1]! : Math.max(largo[i + 1]![j]!, largo[i]![j + 1]!);
  let j = 0;
  return palabras.map((palabra, i) => {
    // Un signo suelto no se dice: nunca se marca.
    if (a[i] === '') return { palabra, bien: true };
    while (j < b.length && a[i] !== b[j] && largo[i]![j + 1]! === largo[i]![j]!) j++;
    const bien = j < b.length && a[i] === b[j];
    if (bien) j++;
    return { palabra, bien };
  });
}

/** Un intento guardado de Hablar: lo que se oyó, la frase que tocaba, si acertó y cuándo (ms epoch). */
export interface IntentoChat {
  id: number;
  frase: string;
  oido: string | null;
  acerto: boolean;
  fecha: number;
}

export type ItemChat =
  | { tipo: 'fecha'; clave: string; etiqueta: string }
  | { tipo: 'wero'; clave: string; frase: string; pendiente: boolean }
  | { tipo: 'usuario'; clave: string; frase: string; oido: string | null; acerto: boolean };

/** «Hoy», «Ayer», «15 de diciembre» y, si es de otro año, «15 de diciembre de 2025». */
export function etiquetaDia(ts: number, ahora: number): string {
  const dias = daysBetween(dayKey(ts), dayKey(ahora));
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  const d = new Date(ts);
  const base = `${d.getDate()} de ${MESES[d.getMonth()]}`;
  return d.getFullYear() === new Date(ahora).getFullYear() ? base : `${base} de ${d.getFullYear()}`;
}

/**
 * La conversación de Hablar en orden de chat, del más viejo al más nuevo: un separador por día, la frase de Wero a
 * la izquierda cada vez que cambia (y otra vez al empezar un día, para que nunca quede una respuesta sin su pregunta)
 * y cada intento del usuario a la derecha. `pendiente` es la frase que toca ahora: si todavía no tiene intento
 * debajo, va al final para que se vea a qué se va a contestar.
 */
export function armarChat(intentos: readonly IntentoChat[], ahora: number, pendiente: string | null): ItemChat[] {
  const items: ItemChat[] = [];
  let dia: string | null = null;
  let frase: string | null = null;
  for (const i of intentos) {
    const clave = dayKey(i.fecha);
    if (clave !== dia) {
      items.push({ tipo: 'fecha', clave: `fecha-${clave}`, etiqueta: etiquetaDia(i.fecha, ahora) });
      dia = clave;
      frase = null;
    }
    if (i.frase !== frase) {
      items.push({ tipo: 'wero', clave: `wero-${i.id}`, frase: i.frase, pendiente: false });
      frase = i.frase;
    }
    items.push({ tipo: 'usuario', clave: `usuario-${i.id}`, frase: i.frase, oido: i.oido, acerto: i.acerto });
  }
  if (pendiente !== null) {
    const hoy = dayKey(ahora);
    if (dia !== hoy) {
      items.push({ tipo: 'fecha', clave: `fecha-${hoy}`, etiqueta: 'Hoy' });
      frase = null;
    }
    if (pendiente !== frase) items.push({ tipo: 'wero', clave: 'wero-pendiente', frase: pendiente, pendiente: true });
  }
  return items;
}

/**
 * What was heard once listening ends: the recogniser's best final answer, or failing that the last partial it showed.
 * One value, so the screen never shows a partial that disagrees with the result.
 */
export function oidoFinal(alternativas: readonly { texto: string }[], ultimoParcial: string): string | null {
  const mejor = alternativas[0]?.texto.trim();
  if (mejor) return mejor;
  return ultimoParcial.trim() || null;
}

export interface VeredictoHablar {
  tono: 'claro' | 'otra' | 'no_oi';
  titulo: string;
  /** What was heard, quoted for the person; null when nothing was. */
  detalle: string | null;
}

/** What the result card says about an attempt: the title and the "I heard" line always come from the same attempt. */
export function veredictoHablar(intento: { oido: string | null; acerto: boolean }): VeredictoHablar {
  if (!intento.oido) return { tono: 'no_oi', titulo: 'No te oí', detalle: null };
  return intento.acerto
    ? { tono: 'claro', titulo: 'Sonó claro', detalle: `Oí: «${intento.oido}»` }
    : { tono: 'otra', titulo: 'Inténtalo otra vez', detalle: `Oí: «${intento.oido}»` };
}
