/** Avisos de los medios: quien pinta uno se entera cuando llega, falla o se borra (los manda services/media.ts). */
const oyentes = new Set<() => void>();

export function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function avisar(): void {
  oyentes.forEach((o) => o());
}
