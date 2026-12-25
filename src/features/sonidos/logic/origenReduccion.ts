import type { Entry } from '@/types';

export interface OrigenReduccion {
  /** `null` cuando la entrada no es una palabra reducida sino un rasgo de gramática («Doble negación»). */
  verbo: 'viene de' | 'suena' | null;
  texto: string;
}

/**
 * De dónde sale una reducción. En el catálogo, «gonna ← going to» trae en `phrase_alt` lo que se escribe completo y
 * «water → suena 'wader'» trae cómo se oye; las de gramática no tienen `phrase_alt` y su nombre va antes de los dos puntos.
 */
export function origenReduccion({ phrase, phrase_alt }: Pick<Entry, 'phrase' | 'phrase_alt'>): OrigenReduccion {
  if (!phrase_alt) return { verbo: null, texto: phrase.split(':')[0] ?? phrase };
  return { verbo: phrase.includes('→') ? 'suena' : 'viene de', texto: phrase_alt };
}
