/** Mis notas: apuntes propios, sueltos o pegados a una frase, una línea de clip, un tema o un error. */

export type TipoNota = 'apunte' | 'frase' | 'regla' | 'clip';
export type TipoOrigen = 'frase' | 'clip' | 'tema' | 'error';

/** De dónde sale una nota. `en` y `es` son una copia: la nota se sigue leyendo aunque el catálogo cambie. */
export interface OrigenNota {
  tipo: TipoOrigen;
  /** El id de la frase, el clip, el tema o el error. Null si la frase no es del catálogo (una de Hablar con Wero). */
  id: string | null;
  /** Solo en un clip: la línea, desde 1. */
  linea?: number;
  en: string;
  es: string;
}

/** Lo que la persona escribe. El tipo no se escoge: sale del origen con el que nació la nota. */
export interface BorradorNota {
  titulo: string;
  texto: string;
  etiquetas: string[];
  origen: OrigenNota | null;
}

export interface Nota extends BorradorNota {
  id: number;
  tipo: TipoNota;
  fijada: boolean;
  creada_en: number;
  editada_en: number;
}
