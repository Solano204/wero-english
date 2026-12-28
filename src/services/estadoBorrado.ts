/** El avance de «Borrar lo descargado». Aparte de quien borra: lo leen las descargas, que esperan mientras tanto. */
export interface AvanceBorrado {
  borrados: number;
  total: number;
}

let avance: AvanceBorrado | null = null;
const oyentes = new Set<() => void>();

/** Null si no se está borrando nada. */
export function avanceBorrado(): AvanceBorrado | null {
  return avance;
}

export function suscribirBorrado(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function ponerBorrado(nuevo: AvanceBorrado | null): void {
  avance = nuevo;
  for (const oyente of oyentes) oyente();
}
