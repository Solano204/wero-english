/** Cuándo se puede enseñar un anuncio. Lo que se recuerda entre una vez y otra vive en el teléfono. */
export interface MarcasAnuncios {
  /** Hasta cuándo no ve anuncios quien vio uno con premio (ms). */
  sinHasta: number;
  /** Cuándo se cerró el último a pantalla completa (ms). */
  ultimoPantalla: number;
}

export const SIN_MARCAS: MarcasAnuncios = { sinHasta: 0, ultimoPantalla: 0 };

/** `premioMs`: a date further away than the prize itself comes from a clock that was moved, and does not count. */
export const enPausa = (m: MarcasAnuncios, ahora: number, premioMs: number): boolean => ahora < m.sinHasta && m.sinHasta - ahora <= premioMs;

export const tocaPantalla = (m: MarcasAnuncios, ahora: number, esperaMs: number): boolean => ahora < m.ultimoPantalla || ahora - m.ultimoPantalla >= esperaMs;

/** Whatever was stored, damaged or old, becomes something that can be used. */
export function leerMarcas(crudo: string | null): MarcasAnuncios {
  try {
    const m = JSON.parse(crudo ?? '') as Partial<MarcasAnuncios> | null;
    const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    return { sinHasta: numero(m?.sinHasta), ultimoPantalla: numero(m?.ultimoPantalla) };
  } catch {
    return SIN_MARCAS;
  }
}
