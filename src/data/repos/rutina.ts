import { esTablaInexistente, getDb } from '@/data/cliente';
import { toEntry } from '@/data/filas';
import { buildFilter } from './cola';
import { rowToState, type QueueRow } from './tarjetas';
import { filtroEstudio } from '@/domain/cola';
import { dayKey } from '@/domain/fechas';
import { TOTAL_RUTINA, armarRutina } from '@/domain/rutina';
import { ORDEN_NO_RECIENTES, SQL_RECIENTES, paramsRecientes } from './rutinaSql';
import type { CardState, ContentFilter, Entry } from '@/types';

export interface EstadoRutina {
  dia: string;
  entryIds: number[];
  hecha: boolean;
  completadaEn: number | null;
  total: number;
}

export interface RutinaCargada extends EstadoRutina {
  due: { entry: Entry; state: CardState }[];
  fresh: { entry: Entry; state: CardState }[];
}

interface FilaRutina {
  entry_ids: string;
  hecha: number;
  completada_en: number | null;
}

function parseIds(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  } catch {
    return [];
  }
}

async function consultarCandidatas(
  usuarioId: number,
  filter: ContentFilter,
  now: number
): Promise<{ entry: Entry; state: CardState }[]> {
  const db = await getDb();
  const f = buildFilter(filtroEstudio(filter));
  const filasRecientes = await db.getAllAsync<{ id: number }>(SQL_RECIENTES, paramsRecientes(usuarioId, now));
  const recientes = new Set(filasRecientes.map((r) => r.id));
  const recientesJson = JSON.stringify([...recientes]);

  const [noDominadasRows, vistasRows] = await Promise.all([
    db.getAllAsync<QueueRow>(
      `SELECT e.*, t.repeticiones, t.intervalo, t.facilidad,
              t.vence_en, t.ultimo_repaso, t.fallos, t.aciertos,
              t.dominada, t.favorito
         FROM entrada e
         LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
        WHERE ${f.sql}
          AND e.tipo != 'regla_fonetica'
          AND (t.dominada IS NULL OR t.dominada = 0)
        ORDER BY ${ORDEN_NO_RECIENTES}
        LIMIT ?;`,
      [usuarioId, ...f.args, recientesJson, TOTAL_RUTINA]
    ),
    db.getAllAsync<QueueRow>(
      `SELECT e.*, t.repeticiones, t.intervalo, t.facilidad,
              t.vence_en, t.ultimo_repaso, t.fallos, t.aciertos,
              t.dominada, t.favorito
         FROM entrada e
         JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
        WHERE ${f.sql}
          AND e.tipo != 'regla_fonetica'
          AND t.ultimo_repaso IS NOT NULL
        ORDER BY ${ORDEN_NO_RECIENTES}
        LIMIT ?;`,
      [usuarioId, ...f.args, recientesJson, TOTAL_RUTINA]
    ),
  ]);

  const noDominadas = noDominadasRows.map((r) => ({ entry: toEntry(r), state: rowToState(r) }));
  const vistas = vistasRows.map((r) => ({ entry: toEntry(r), state: rowToState(r) }));

  const distintas = new Set([...noDominadas, ...vistas].map((c) => c.entry.id).filter((id) => !recientes.has(id)));
  let relleno: { entry: Entry; state: CardState }[] = [];
  if (distintas.size < TOTAL_RUTINA) {
    const extraRows = await db.getAllAsync<QueueRow>(
      `SELECT e.*, t.repeticiones, t.intervalo, t.facilidad,
              t.vence_en, t.ultimo_repaso, t.fallos, t.aciertos,
              t.dominada, t.favorito
         FROM entrada e
         LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
        WHERE ${f.sql}
          AND e.tipo != 'regla_fonetica'
        ORDER BY ${ORDEN_NO_RECIENTES}
        LIMIT ?;`,
      [usuarioId, ...f.args, recientesJson, TOTAL_RUTINA * 3]
    );
    relleno = extraRows.map((r) => ({ entry: toEntry(r), state: rowToState(r) }));
  }

  return armarRutina(noDominadas, vistas, relleno, TOTAL_RUTINA, undefined, recientes);
}

/**
 * Obtiene la rutina del usuario para hoy; si aún no existe fila para `dayKey()`,
 * arma una nueva (`TOTAL_RUTINA` frases) y la guarda en SQLite. Si la tabla no
 * existe por un fallo de migración, devuelve null sin tumbar el inicio.
 */
export async function getEstadoRutinaHoy(
  usuarioId: number,
  filter: ContentFilter,
  now = Date.now()
): Promise<EstadoRutina | null> {
  try {
    const db = await getDb();
    const dia = dayKey(now);

    const row = await db.getFirstAsync<FilaRutina>(
      'SELECT entry_ids, hecha, completada_en FROM rutina_diaria WHERE usuario_id = ? AND dia = ?;',
      [usuarioId, dia]
    );

    if (row) {
      const entryIds = parseIds(row.entry_ids);
      if (entryIds.length > 0) {
        return {
          dia,
          entryIds,
          hecha: row.hecha === 1,
          completadaEn: row.completada_en,
          total: entryIds.length,
        };
      }
    }

    const elegidas = await consultarCandidatas(usuarioId, filter, now);
    const entryIds = elegidas.map((c) => c.entry.id);

    if (entryIds.length > 0) {
      await db.runAsync(
        `INSERT INTO rutina_diaria (usuario_id, dia, entry_ids, hecha, completada_en)
         VALUES (?, ?, ?, 0, NULL)
         ON CONFLICT(usuario_id, dia) DO UPDATE SET
           entry_ids = CASE WHEN json_array_length(rutina_diaria.entry_ids) = 0
                            THEN excluded.entry_ids ELSE rutina_diaria.entry_ids END;`,
        [usuarioId, dia, JSON.stringify(entryIds)]
      );
    }

    return {
      dia,
      entryIds,
      hecha: false,
      completadaEn: null,
      total: entryIds.length,
    };
  } catch (err) {
    if (esTablaInexistente(err)) return null;
    throw err;
  }
}

/** Carga las tarjetas reales de la rutina de hoy separadas en `due` (repaso) y `fresh` (nuevas). */
export async function cargarTarjetasRutinaHoy(
  usuarioId: number,
  filter: ContentFilter,
  now = Date.now()
): Promise<RutinaCargada> {
  const estado = await getEstadoRutinaHoy(usuarioId, filter, now);
  if (!estado || estado.entryIds.length === 0) {
    return {
      dia: estado?.dia ?? dayKey(now),
      entryIds: [],
      hecha: false,
      completadaEn: null,
      total: 0,
      due: [],
      fresh: [],
    };
  }

  const db = await getDb();
  const placeholders = estado.entryIds.map(() => '?').join(',');
  const rows = await db.getAllAsync<QueueRow>(
    `SELECT e.*, t.repeticiones, t.intervalo, t.facilidad,
            t.vence_en, t.ultimo_repaso, t.fallos, t.aciertos,
            t.dominada, t.favorito
       FROM entrada e
       LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
      WHERE e.id IN (${placeholders});`,
    [usuarioId, ...estado.entryIds]
  );

  const porId = new Map(rows.map((r) => [r.id, { entry: toEntry(r), state: rowToState(r) }]));
  const due: { entry: Entry; state: CardState }[] = [];
  const fresh: { entry: Entry; state: CardState }[] = [];

  for (const id of estado.entryIds) {
    const item = porId.get(id);
    if (!item) continue;
    if (item.state.ultimo_repaso !== null) due.push(item);
    else fresh.push(item);
  }

  return { ...estado, due, fresh };
}

/** Marca como hecha la rutina del día para que la pantalla principal refleje el cierre y permita repetir. */
export async function marcarRutinaHecha(
  usuarioId: number,
  dia = dayKey(),
  now = Date.now()
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE rutina_diaria SET hecha = 1, completada_en = ? WHERE usuario_id = ? AND dia = ?;',
    [now, usuarioId, dia]
  );
}
