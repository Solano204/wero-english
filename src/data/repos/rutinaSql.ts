/**
 * El SQL de «frases distintas cada día» como módulo puro, para probarlo en Node contra SQLite
 * (scripts/check-rutina-distinta.mjs). Lo ejecuta repos/rutina.ts.
 */
import { dayKey } from '@/domain/fechas';
import { DIAS_SIN_REPETIR } from '@/domain/rutina';

/** Ids de las rutinas de los últimos días, sin contar la de hoy. */
export const SQL_RECIENTES = `SELECT DISTINCT CAST(j.value AS INTEGER) AS id
  FROM rutina_diaria r, json_each(r.entry_ids) j
  WHERE r.usuario_id = ? AND r.dia >= ? AND r.dia < ?;`;

export function paramsRecientes(usuarioId: number, now: number): [number, string, string] {
  const desde = new Date(now);
  desde.setDate(desde.getDate() - DIAS_SIN_REPETIR);
  return [usuarioId, dayKey(desde.getTime()), dayKey(now)];
}

/** ORDER BY que deja al final las recientes (param: los ids en JSON), y al azar dentro de cada grupo. */
export const ORDEN_NO_RECIENTES = 'e.id IN (SELECT value FROM json_each(?)), RANDOM()';
