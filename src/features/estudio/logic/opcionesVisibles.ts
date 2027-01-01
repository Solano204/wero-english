/** Lógica pura de la lista de opciones ya contestada. Sin React: `check:rutina-veredicto` la prueba con node. */

/** Dónde quedó una opción dentro de su lista (dp). */
export interface LugarOpcion {
  y: number;
  alto: number;
}

/**
 * Lo que la lista enseña al contestar: el alto mínimo que guarda (una opción si acertaste, la elegida y la correcta si
 * no) y hasta dónde se desliza. Si las dos no caben juntas, gana la correcta. Null mientras falte medir alguna.
 */
export function vistaVeredicto({ correcta, elegida, visible, hueco }: { correcta?: LugarOpcion; elegida?: LugarOpcion; visible: number; hueco: number }): { y: number; altoMinimo: number } | null {
  if (!correcta || !elegida) return null;
  if (correcta.y === elegida.y) return { y: correcta.y, altoMinimo: correcta.alto };
  const altoMinimo = correcta.alto + elegida.alto + hueco;
  const ventana = Math.max(visible, altoMinimo);
  const arriba = Math.min(correcta.y, elegida.y);
  const abajo = Math.max(correcta.y + correcta.alto, elegida.y + elegida.alto);
  if (abajo - arriba <= ventana) return { y: arriba, altoMinimo };
  return { y: correcta.y > elegida.y ? correcta.y + correcta.alto - ventana : correcta.y, altoMinimo };
}
