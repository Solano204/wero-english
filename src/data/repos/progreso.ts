import { getDb } from '@/data/cliente';
import { correr, type Parte } from './lote';
import { consultaNuevasHoy } from './cola';
import { dayKey, daysBetween } from '@/domain/fechas';
import type { SessionSummary } from '@/types';

export interface DayRecord {
  dia: string;
  respuestas: number;
  aciertos: number;
}

/** Crea la fila de progreso si no existe. Se llama al crear la cuenta. */
export async function initProgress(usuarioId: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR IGNORE INTO progreso (usuario_id) VALUES (?);',
    [usuarioId]
  );
}

/**
 * Registra que hubo actividad hoy y devuelve la racha resultante.
 *
 * La regla del mockup: perder la racha no cuesta nada. Si el usuario
 * falta un día, la racha vuelve a 1 y no se le menciona jamás.
 */
export async function touchStreak(
  usuarioId: number,
  now = Date.now()
): Promise<{ racha: number; esNuevoDia: boolean }> {
  const db = await getDb();
  const hoy = dayKey(now);

  const row = await db.getFirstAsync<{
    racha: number;
    racha_max: number;
    ultimo_dia: string | null;
  }>('SELECT racha, racha_max, ultimo_dia FROM progreso WHERE usuario_id = ?;',
    [usuarioId]
  );

  if (!row) {
    await initProgress(usuarioId);
    await db.runAsync(
      'UPDATE progreso SET racha = 1, racha_max = 1, ultimo_dia = ? WHERE usuario_id = ?;',
      [hoy, usuarioId]
    );
    return { racha: 1, esNuevoDia: true };
  }

  if (row.ultimo_dia === hoy) {
    return { racha: row.racha, esNuevoDia: false };
  }

  const gap = row.ultimo_dia ? daysBetween(row.ultimo_dia, hoy) : 999;
  const racha = gap === 1 ? row.racha + 1 : 1;
  const max = Math.max(racha, row.racha_max);

  await db.runAsync(
    'UPDATE progreso SET racha = ?, racha_max = ?, ultimo_dia = ? WHERE usuario_id = ?;',
    [racha, max, hoy, usuarioId]
  );

  return { racha, esNuevoDia: true };
}

/** The streak as it is, without touching it. */
export async function getStreak(usuarioId: number): Promise<number> {
  const db = await getDb();
  const fila = await db.getFirstAsync<{ racha: number }>('SELECT racha FROM progreso WHERE usuario_id = ?;', [usuarioId]);
  return fila?.racha ?? 0;
}

export async function startSession(
  usuarioId: number,
  now = Date.now()
): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO sesion (usuario_id, dia, inicio) VALUES (?,?,?);',
    [usuarioId, dayKey(now), now]
  );
  return res.lastInsertRowId;
}

/** What a session has so far: answers, right ones and new phrases. */
type AvanceSesion = Pick<SessionSummary, 'total' | 'correct' | 'newCards'>;

type Db = Awaited<ReturnType<typeof getDb>>;

/** Leaves the session with these totals and adds to the account only what was missing: saving twice adds nothing. */
async function ponerAvance(db: Db, sesionId: number, usuarioId: number, data: AvanceSesion): Promise<void> {
  await db.runAsync(
    `UPDATE progreso SET
       total_respuestas = total_respuestas + ? - COALESCE((SELECT respuestas FROM sesion WHERE id = ?), 0),
       total_aciertos   = total_aciertos   + ? - COALESCE((SELECT aciertos FROM sesion WHERE id = ?), 0)
     WHERE usuario_id = ?;`,
    [data.total, sesionId, data.correct, sesionId, usuarioId]
  );
  await db.runAsync('UPDATE sesion SET respuestas = ?, aciertos = ?, nuevas = ? WHERE id = ?;', [data.total, data.correct, data.newCards, sesionId]);
}

/** After each answer: the day's goal and the streak count it even if the app is closed before the session ends. */
export async function guardarAvance(sesionId: number, usuarioId: number, data: AvanceSesion): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(() => ponerAvance(db, sesionId, usuarioId, data));
  await touchStreak(usuarioId);
}

export async function endSession(
  sesionId: number,
  usuarioId: number,
  data: AvanceSesion,
  now = Date.now()
): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await ponerAvance(db, sesionId, usuarioId, data);
    await db.runAsync('UPDATE sesion SET fin = ? WHERE id = ?;', [now, sesionId]);
    await db.runAsync('UPDATE progreso SET total_sesiones = total_sesiones + 1 WHERE usuario_id = ?;', [usuarioId]);
  });
}

/** Cuántas frases nuevas entraron hoy (hora local) por sesiones de estudio. */
export async function getNuevasHoy(usuarioId: number, now = Date.now()): Promise<number> {
  const db = await getDb();
  const q = consultaNuevasHoy(usuarioId, now);
  const row = await db.getFirstAsync<{ n: number }>(q.sql, q.params);
  return row?.n ?? 0;
}

/** Los últimos N días con actividad. Alimenta la gráfica de P-13. */
export function parteDiasRecientes(usuarioId: number, days = 30): Parte<DayRecord[]> {
  return {
    sql: `SELECT dia, SUM(respuestas) AS respuestas, SUM(aciertos) AS aciertos
       FROM sesion WHERE usuario_id = ?
      GROUP BY dia ORDER BY dia DESC LIMIT ?`,
    params: [usuarioId, days],
    columnas: ['dia', 'respuestas', 'aciertos'],
    // En lote, json_group_array no garantiza el orden de la subconsulta: se vuelve a ordenar igual (más reciente primero).
    leer: (filas) => (filas as unknown as DayRecord[]).slice().sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0)),
  };
}

export function getRecentDays(usuarioId: number, days = 30): Promise<DayRecord[]> {
  return correr(parteDiasRecientes(usuarioId, days));
}

export async function getLastActive(
  usuarioId: number
): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ ultimo_dia: string | null }>(
    'SELECT ultimo_dia FROM progreso WHERE usuario_id = ?;',
    [usuarioId]
  );
  return row?.ultimo_dia ?? null;
}
