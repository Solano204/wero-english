/**
 * Los resultados de los ejercicios de gramática como SQL puro, para probarlo en Node contra SQLite
 * (scripts/check-ejercicios.mjs). Lo ejecuta repos/ejerciciosGramatica.ts.
 */

/** Suma un intento; resuelto se queda en 1 una vez que se logró (MAX). */
export const SQL_REGISTRAR_EJERCICIO = `INSERT INTO ejercicio_gramatica (usuario_id, tema_id, indice, resuelto, intentos, respondido_en)
  VALUES (?, ?, ?, ?, 1, ?)
  ON CONFLICT (usuario_id, tema_id, indice) DO UPDATE SET
    resuelto = MAX(ejercicio_gramatica.resuelto, excluded.resuelto),
    intentos = ejercicio_gramatica.intentos + 1,
    respondido_en = excluded.respondido_en;`;

export const SQL_RESULTADOS_TEMA =
  'SELECT indice, resuelto, intentos FROM ejercicio_gramatica WHERE usuario_id = ? AND tema_id = ?;';

export interface ResultadoEjercicio {
  resuelto: boolean;
  intentos: number;
}

export function paramsRegistrar(usuarioId: number, temaId: string, indice: number, resuelto: boolean, ahora: number): (string | number)[] {
  return [usuarioId, temaId, indice, resuelto ? 1 : 0, ahora];
}

export function resultadosDeFilas(filas: readonly { indice: number; resuelto: number; intentos: number }[]): Map<number, ResultadoEjercicio> {
  return new Map(filas.map((f) => [f.indice, { resuelto: f.resuelto === 1, intentos: f.intentos }]));
}

/** «2 de 4 resueltos», o null si todavía no se ha comprobado ninguno. */
export function resumenResultados(resultados: ReadonlyMap<number, ResultadoEjercicio>, total: number): string | null {
  if (resultados.size === 0) return null;
  const resueltos = [...resultados.values()].filter((r) => r.resuelto).length;
  return `${resueltos} de ${total} ${total === 1 ? 'resuelto' : 'resueltos'}`;
}
