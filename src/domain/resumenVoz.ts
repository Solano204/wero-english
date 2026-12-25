import type { ConversacionVoz } from './historialVoz';
import { textoVisible, tramosDeErrores, type ErrorVoz, type LineaVoz } from './transcripcionVoz';

/** Lo que se cuenta de una conversación con Wero: sale solo de sus renglones y de lo que marcó el corrector. */

export interface ErrorRepaso extends ErrorVoz {
  /** La frase entera que dijo la persona, ya con lo correcto en su lugar. */
  frase: string;
}

export interface ResumenVoz {
  frases: number;
  /** Las revisadas que no tenían ningún error (una sugerencia no es un error). */
  bien: number;
  errores: ErrorRepaso[];
}

const mias = (lineas: readonly LineaVoz[]): LineaVoz[] => lineas.filter((l) => l.quien === 'tu' && textoVisible(l) !== '');
const igual = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Lo que dijo, con cada parte equivocada cambiada por la correcta. */
export function fraseCorregida(texto: string, errores: readonly ErrorVoz[]): string {
  const tramos = tramosDeErrores(texto, errores);
  return tramos.map((t) => (t.clase ? (errores.find((e) => igual(e.dijo, t.texto))?.correcto ?? t.texto) : t.texto)).join('');
}

export function resumenDe(lineas: readonly LineaVoz[]): ResumenVoz {
  const dichas = mias(lineas);
  const deError = (l: LineaVoz): ErrorVoz[] => (l.errores ?? []).filter((e) => e.clase === 'error');
  return {
    frases: dichas.length,
    bien: dichas.filter((l) => l.errores !== undefined && deError(l).length === 0).length,
    errores: dichas.flatMap((l) => {
      const suyos = deError(l);
      const frase = fraseCorregida(textoVisible(l), suyos);
      return suyos.map((e) => ({ ...e, frase }));
    }),
  };
}

/** Segundos y frases dichas con Wero en las conversaciones que empezaron desde esa fecha (ms). */
export function habladoDesde(historial: readonly ConversacionVoz[], desde: number): { segundos: number; frases: number } {
  return historial
    .filter((c) => c.inicio >= desde)
    .reduce((t, c) => ({ segundos: t.segundos + (c.segundos ?? 0), frases: t.frases + mias(c.lineas).length }), { segundos: 0, frases: 0 });
}

/** «4:12». */
export function textoReloj(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
