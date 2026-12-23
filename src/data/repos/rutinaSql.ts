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

/**
 * Ids del último día con rutina, hoy incluido: las sesiones anteriores de hoy o, tras una pausa más larga que
 * DIAS_SIN_REPETIR, la última que hizo. Params: usuario, usuario.
 */
export const SQL_ULTIMO_DIA = `SELECT DISTINCT CAST(j.value AS INTEGER) AS id
  FROM rutina_diaria r, json_each(r.entry_ids) j
  WHERE r.usuario_id = ? AND r.dia = (SELECT MAX(dia) FROM rutina_diaria WHERE usuario_id = ?);`;

/** Suma las frases de una sesión a las del día, sin tocar `hecha`. Params: usuario, día, ids en JSON. */
export const SQL_SUMAR_AL_DIA = `INSERT INTO rutina_diaria (usuario_id, dia, entry_ids, hecha, completada_en)
  VALUES (?, ?, ?, 0, NULL)
  ON CONFLICT(usuario_id, dia) DO UPDATE SET entry_ids = (
    SELECT json_group_array(value) FROM (
      SELECT value FROM json_each(rutina_diaria.entry_ids) UNION SELECT value FROM json_each(excluded.entry_ids)
    )
  );`;

export function paramsRecientes(usuarioId: number, now: number): [number, string, string] {
  const desde = new Date(now);
  desde.setDate(desde.getDate() - DIAS_SIN_REPETIR);
  return [usuarioId, dayKey(desde.getTime()), dayKey(now)];
}

/** ORDER BY que deja al final las recientes (param: los ids en JSON), y al azar dentro de cada grupo. */
export const ORDEN_NO_RECIENTES = 'e.id IN (SELECT value FROM json_each(?)), RANDOM()';
