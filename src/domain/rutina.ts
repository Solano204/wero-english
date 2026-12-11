/** Total de frases de la rutina diaria. */
export const TOTAL_RUTINA = 10;

/** Cuántas frases de la rutina salen de las que todavía no se dominan. */
export const RUTINA_NO_DOMINADAS = 7;

/** Cuántas frases de la rutina salen de repaso de las ya vistas. */
export const RUTINA_REPASO = TOTAL_RUTINA - RUTINA_NO_DOMINADAS;

/**
 * Arma la rutina diaria de `TOTAL_RUTINA` frases: hasta `RUTINA_NO_DOMINADAS`
 * que todavía no domina y `RUTINA_REPASO` de repaso ya vistas. Si no alcanzan
 * en alguno de los grupos, rellena con el otro y con `relleno` sin duplicar.
 */
export function armarRutina<T extends { entry: { id: number } }>(
  noDominadas: readonly T[],
  vistas: readonly T[],
  relleno: readonly T[] = [],
  total = TOTAL_RUTINA,
  noDominadasObjetivo = RUTINA_NO_DOMINADAS
): T[] {
  const repasoObjetivo = Math.max(0, total - noDominadasObjetivo);
  const elegidas: T[] = [];
  const usadas = new Set<number>();

  const agregarDesde = (fuente: readonly T[], maximoGrupo: number) => {
    let tomadas = 0;
    for (const item of fuente) {
      if (elegidas.length >= total || tomadas >= maximoGrupo) break;
      const id = item.entry.id;
      if (usadas.has(id)) continue;
      usadas.add(id);
      elegidas.push(item);
      tomadas++;
    }
  };

  agregarDesde(noDominadas, noDominadasObjetivo);
  agregarDesde(vistas, repasoObjetivo);

  if (elegidas.length < total) agregarDesde(vistas, total - elegidas.length);
  if (elegidas.length < total) agregarDesde(noDominadas, total - elegidas.length);
  if (elegidas.length < total) agregarDesde(relleno, total - elegidas.length);

  return elegidas;
}
