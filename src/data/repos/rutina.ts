import { esTablaInexistente, getDb } from '@/data/cliente';
import { toEntry } from '@/data/filas';
import { buildFilter } from './cola';
import { tomarNuevasComunidad } from './comunidad';
import { ID_COMUNIDAD } from '@/domain/comunidad';
import { rowToState, type QueueRow } from './tarjetas';
import { dayKey } from '@/domain/fechas';
import { TOTAL_RUTINA, armarRutina } from '@/domain/rutina';
import { ORDEN_NO_RECIENTES, SQL_RECIENTES, SQL_SUMAR_AL_DIA, SQL_ULTIMO_DIA, paramsRecientes } from './rutinaSql';
import type { CardState, ContentFilter, Entry } from '@/types';

export interface EstadoRutina {
  hecha: boolean;
}

interface Candidata {
  entry: Entry;
  state: CardState;
}

export interface RutinaCargada {
  dia: string;
  due: Candidata[];
  fresh: Candidata[];
}

/** Una de la comunidad que no se ha estudiado no entra con las demás: se suma aparte, con su tope del día. */
const SIN_COMUNIDAD_NUEVA = `(e.id < ${ID_COMUNIDAD} OR t.ultimo_repaso IS NOT NULL)`;

/** Respeta los niveles de Ajustes. Con las nuevas del nivel agotadas siguen las vistas por dominar y luego las dominadas. */
async function consultarCandidatas(
  usuarioId: number,
  filter: ContentFilter,
  now: number
): Promise<Candidata[]> {
  const db = await getDb();
  const f = buildFilter(filter);
  const filasRecientes = await db.getAllAsync<{ id: number }>(SQL_RECIENTES, paramsRecientes(usuarioId, now));
  const filasUltimas = await db.getAllAsync<{ id: number }>(SQL_ULTIMO_DIA, [usuarioId, usuarioId]);
  const recientes = new Set([...filasRecientes, ...filasUltimas].map((r) => r.id));
  const recientesJson = JSON.stringify([...recientes]);

  const traerNoDominadas = (soloSinVer: boolean) =>
    db.getAllAsync<QueueRow>(
      `SELECT e.*, t.repeticiones, t.intervalo, t.facilidad,
              t.vence_en, t.ultimo_repaso, t.fallos, t.aciertos,
              t.dominada, t.favorito
         FROM entrada e
         LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
        WHERE ${f.sql}
          AND e.tipo != 'regla_fonetica'
          AND ${SIN_COMUNIDAD_NUEVA}
          AND ${soloSinVer ? 't.ultimo_repaso IS NULL' : '(t.dominada IS NULL OR t.dominada = 0)'}
        ORDER BY ${ORDEN_NO_RECIENTES}
        LIMIT ?;`,
      [usuarioId, ...f.args, recientesJson, TOTAL_RUTINA]
    );

  const [sinVerRows, vistasRows] = await Promise.all([
    traerNoDominadas(true),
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

  const quedanSinVer = sinVerRows.filter((r) => !recientes.has(r.id)).length;
  const porDominarRows = quedanSinVer < TOTAL_RUTINA ? await traerNoDominadas(false) : [];
  const noDominadas = [...sinVerRows, ...porDominarRows].map((r) => ({ entry: toEntry(r), state: rowToState(r) }));
  const vistas = vistasRows.map((r) => ({ entry: toEntry(r), state: rowToState(r) }));

  const distintas = new Set([...noDominadas, ...vistas].map((c) => c.entry.id).filter((id) => !recientes.has(id)));
  let relleno: Candidata[] = [];
  if (distintas.size < TOTAL_RUTINA) {
    const extraRows = await db.getAllAsync<QueueRow>(
      `SELECT e.*, t.repeticiones, t.intervalo, t.facilidad,
              t.vence_en, t.ultimo_repaso, t.fallos, t.aciertos,
              t.dominada, t.favorito
         FROM entrada e
         LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
        WHERE ${f.sql}
          AND e.tipo != 'regla_fonetica'
          AND ${SIN_COMUNIDAD_NUEVA}
        ORDER BY ${ORDEN_NO_RECIENTES}
        LIMIT ?;`,
      [usuarioId, ...f.args, recientesJson, TOTAL_RUTINA * 3]
    );
    relleno = extraRows.map((r) => ({ entry: toEntry(r), state: rowToState(r) }));
  }

  return armarRutina(noDominadas, vistas, relleno, TOTAL_RUTINA, undefined, recientes);
}

/**
 * Si la rutina de hoy ya se terminó al menos una vez. Solo lee: abrir Practicar no gasta frases. Si la tabla no
 * existe por un fallo de migración, devuelve null sin tumbar el inicio.
 */
export async function getEstadoRutinaHoy(usuarioId: number, now = Date.now()): Promise<EstadoRutina | null> {
  try {
    const db = await getDb();
    const row = await db.getFirstAsync<{ hecha: number }>(
      'SELECT hecha FROM rutina_diaria WHERE usuario_id = ? AND dia = ?;',
      [usuarioId, dayKey(now)]
    );
    return { hecha: row?.hecha === 1 };
  } catch (err) {
    if (esTablaInexistente(err)) return null;
    throw err;
  }
}

/**
 * Arma una rutina NUEVA cada vez que se llama (una por sesión, también dentro del mismo día), separada en `due`
 * (repaso) y `fresh` (nuevas), y suma sus frases a las del día para que las siguientes no las repitan. Las nuevas de la
 * comunidad se suman a las 10, no quitan lugar.
 */
export async function nuevaRutina(usuarioId: number, filter: ContentFilter, now = Date.now()): Promise<RutinaCargada> {
  const db = await getDb();
  const dia = dayKey(now);
  const elegidas = [...(await consultarCandidatas(usuarioId, filter, now)), ...(await tomarNuevasComunidad(usuarioId, filter, now))];
  if (elegidas.length > 0) {
    await db.runAsync(SQL_SUMAR_AL_DIA, [usuarioId, dia, JSON.stringify(elegidas.map((c) => c.entry.id))]);
  }
  return {
    dia,
    due: elegidas.filter((c) => c.state.ultimo_repaso !== null),
    fresh: elegidas.filter((c) => c.state.ultimo_repaso === null),
  };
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
