import { esTablaInexistente, getDb } from '@/data/cliente';
import type { ActoId, AvanceEscenario, EstadoEscenario, FinalCual } from '@/types/aventura';

interface FilaAvance {
  escenario_id: string;
  estado: string;
  acto_id: string;
  nodo_idx: number;
  puntos: number;
  pasos_hechos: number;
  final_cual: string | null;
  actualizado_en: number;
}

function mapearFila(r: FilaAvance): AvanceEscenario {
  return {
    escenarioId: r.escenario_id,
    estado: r.estado as EstadoEscenario,
    actoId: r.acto_id as ActoId,
    nodoIdx: r.nodo_idx,
    puntos: r.puntos,
    pasosHechos: r.pasos_hechos,
    finalCual: (r.final_cual as FinalCual | null) ?? null,
    actualizadoEn: r.actualizado_en,
  };
}

/** Devuelve el avance de todos los escenarios iniciados o terminados del usuario. */
export async function getAvancesAventura(
  usuarioId: number
): Promise<Map<string, AvanceEscenario>> {
  try {
    const db = await getDb();
    const rows = await db.getAllAsync<FilaAvance>(
      `SELECT escenario_id, estado, acto_id, nodo_idx, puntos, pasos_hechos, final_cual, actualizado_en
         FROM aventura_progreso
        WHERE usuario_id = ?;`,
      [usuarioId]
    );
    const out = new Map<string, AvanceEscenario>();
    for (const r of rows) out.set(r.escenario_id, mapearFila(r));
    return out;
  } catch (err) {
    if (esTablaInexistente(err)) return new Map();
    throw err;
  }
}

/** Devuelve el avance de un escenario para el usuario, o null si no lo ha empezado. */
export async function getAvanceEscenario(
  usuarioId: number,
  escenarioId: string
): Promise<AvanceEscenario | null> {
  try {
    const db = await getDb();
    const row = await db.getFirstAsync<FilaAvance>(
      `SELECT escenario_id, estado, acto_id, nodo_idx, puntos, pasos_hechos, final_cual, actualizado_en
         FROM aventura_progreso
        WHERE usuario_id = ? AND escenario_id = ?;`,
      [usuarioId, escenarioId]
    );
    return row ? mapearFila(row) : null;
  } catch (err) {
    if (esTablaInexistente(err)) return null;
    throw err;
  }
}

/** Guarda o actualiza el avance del escenario en SQLite. */
export async function guardarAvanceEscenario(
  usuarioId: number,
  avance: AvanceEscenario
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO aventura_progreso
       (usuario_id, escenario_id, estado, acto_id, nodo_idx, puntos, pasos_hechos, final_cual, actualizado_en)
     VALUES (?,?,?,?,?,?,?,?,?)
     ON CONFLICT(usuario_id, escenario_id) DO UPDATE SET
       estado         = excluded.estado,
       acto_id        = excluded.acto_id,
       nodo_idx       = excluded.nodo_idx,
       puntos         = excluded.puntos,
       pasos_hechos   = excluded.pasos_hechos,
       final_cual     = excluded.final_cual,
       actualizado_en = excluded.actualizado_en;`,
    [
      usuarioId,
      avance.escenarioId,
      avance.estado,
      avance.actoId,
      avance.nodoIdx,
      avance.puntos,
      avance.pasosHechos,
      avance.finalCual,
      avance.actualizadoEn,
    ]
  );
}

/** Borra el avance de un escenario para rejugarlo desde cero. */
export async function reiniciarEscenario(
  usuarioId: number,
  escenarioId: string
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'DELETE FROM aventura_progreso WHERE usuario_id = ? AND escenario_id = ?;',
    [usuarioId, escenarioId]
  );
}
