/** Cuándo se puede enseñar un anuncio. Lo que se recuerda entre una vez y otra vive en el teléfono. */
export interface MarcasAnuncios {
  /** Hasta cuándo no ve anuncios quien vio uno con premio (ms). */
  sinHasta: number;
  /** Cuándo se cerró el último a pantalla completa (ms). */
  ultimoPantalla: number;
  /** Uso con la app en pantalla desde el último a pantalla completa (ms): sin Hablar con Wero ni la app cerrada. */
  usoMs: number;
}

export const SIN_MARCAS: MarcasAnuncios = { sinHasta: 0, ultimoPantalla: 0, usoMs: 0 };

/** `premioMs`: a date further away than the prize itself comes from a clock that was moved, and does not count. */
export const enPausa = (m: MarcasAnuncios, ahora: number, premioMs: number): boolean => ahora < m.sinHasta && m.sinHasta - ahora <= premioMs;

/** Toca uno a pantalla completa cuando el uso contado ya llegó a la espera. */
export const tocaPantalla = (usoMs: number, esperaMs: number): boolean => usoMs >= esperaMs;

/** Whatever was stored, damaged or old, becomes something that can be used. */
export function leerMarcas(crudo: string | null): MarcasAnuncios {
  try {
    const m = JSON.parse(crudo ?? '') as Partial<MarcasAnuncios> | null;
    const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    return { sinHasta: numero(m?.sinHasta), ultimoPantalla: numero(m?.ultimoPantalla), usoMs: Math.max(0, numero(m?.usoMs)) };
  } catch {
    return SIN_MARCAS;
  }
}
