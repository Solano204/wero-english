/**
 * El SQL de «qué ya vio» (tabla `extra_visto`) y de «cuánto habló con Wero» (`voz_hablada`, v19), puro, para que la
 * misma consulta que corre en el teléfono se pruebe en Node (scripts/check-vistos.mjs). Lo ejecuta repos/vistos.ts.
 */
export type ModuloVisto = 'gramatica' | 'clip' | 'clip-linea';

/** Volver a verlo solo actualiza la fecha. */
export const SQL_MARCAR_VISTO = `INSERT INTO extra_visto (usuario_id, modulo, item_id, visto_en) VALUES (?, ?, ?, ?)
  ON CONFLICT(usuario_id, modulo, item_id) DO UPDATE SET visto_en = excluded.visto_en;`;

export const SQL_LEER_VISTOS = 'SELECT item_id, visto_en FROM extra_visto WHERE usuario_id = ? AND modulo = ? ORDER BY visto_en ASC;';

/** Una fila por conversación: guardar otra vez la misma (mismo `inicio`) la reemplaza, nunca la suma dos veces. */
export const SQL_GUARDAR_HABLADO = `INSERT INTO voz_hablada (usuario_id, inicio, segundos, frases) VALUES (?, ?, ?, ?)
  ON CONFLICT(usuario_id, inicio) DO UPDATE SET segundos = excluded.segundos, frases = excluded.frases;`;

/** Params: usuario, desde (ms). */
export const SQL_SUMAR_HABLADO =
  'SELECT COALESCE(SUM(segundos), 0) AS segundos, COALESCE(SUM(frases), 0) AS frases FROM voz_hablada WHERE usuario_id = ? AND inicio >= ?;';

export interface AvanceClip {
  /** La línea más lejana a la que llegó, contando desde 1. */
  linea: number;
  /** Llegó al final. */
  visto: boolean;
  vistoEn: number;
}

/** `clip-linea` guarda `id#línea`: la más lejana es el avance. */
export const itemLinea = (clipId: string, linea: number): string => `${clipId}#${linea}`;

/** Junta las líneas y los clips terminados en el avance de cada clip. */
export function avanceDeClips(
  lineas: readonly { item_id: string; visto_en: number }[],
  terminados: readonly { item_id: string }[]
): Map<string, AvanceClip> {
  const vistos = new Set(terminados.map((t) => t.item_id));
  const avance = new Map<string, AvanceClip>();
  for (const { item_id, visto_en } of lineas) {
    const corte = item_id.lastIndexOf('#');
    const id = item_id.slice(0, corte);
    const linea = Number(item_id.slice(corte + 1));
    const previo = avance.get(id);
    avance.set(id, {
      linea: Math.max(previo?.linea ?? 0, linea),
      visto: vistos.has(id),
      vistoEn: Math.max(previo?.vistoEn ?? 0, visto_en),
    });
  }
  return avance;
}
