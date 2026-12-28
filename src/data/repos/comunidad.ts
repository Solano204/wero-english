import type { SQLiteDatabase } from 'expo-sqlite';
import { getDb } from '@/data/cliente';
import { mediosDeFrase } from '@/config/medios';
import { toEntry, type EntryRow } from '@/data/filas';
import { ID_COMUNIDAD, elegirComunidad, filaDeFrase, paqueteDeTexto, type PaqueteComunidad } from '@/domain/comunidad';
import { dayKey } from '@/domain/fechas';
import { newCardState } from '@/domain/sm2';
import { buildFilter, type Consulta } from './cola';
import type { CardState, ContentFilter, Entry } from '@/types';

/**
 * El paquete de la comunidad en la base: se aplica entero en una transacción o no se aplica. El texto del vigente se
 * guarda en `app_meta`, para volver a poner las correcciones cuando el catálogo del APK se resiembra.
 */
const CLAVE_PAQUETE = 'comunidad_paquete';
const CLAVE_REVISADO = 'comunidad_revisado';
export const CLAVE_CATALOGO = 'catalog_version';

type Db = Pick<SQLiteDatabase, 'getFirstAsync' | 'getAllAsync' | 'runAsync'>;

async function leerMeta(db: Db, clave: string): Promise<string | null> {
  return (await db.getFirstAsync<{ valor: string }>('SELECT valor FROM app_meta WHERE clave = ?;', [clave]))?.valor ?? null;
}

async function guardarMeta(db: Db, clave: string, valor: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO app_meta (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor;',
    [clave, valor]
  );
}

export async function getPaqueteComunidad(): Promise<PaqueteComunidad | null> {
  return paqueteDeTexto(await leerMeta(await getDb(), CLAVE_PAQUETE));
}

export async function getUltimaRevision(): Promise<number> {
  return Number((await leerMeta(await getDb(), CLAVE_REVISADO)) ?? 0) || 0;
}

export async function anotarRevision(cuando: number): Promise<void> {
  await guardarMeta(await getDb(), CLAVE_REVISADO, String(cuando));
}

/** Las correcciones del paquete vigente sobre las frases del catálogo. La llama también el sembrado, en su transacción. */
export async function aplicarCorrecciones(db: Db, paquete: PaqueteComunidad | null): Promise<void> {
  for (const c of paquete?.correcciones ?? []) {
    // Los nombres de columna salen de CAMPOS_CORREGIBLES (leerPaquete), no del archivo.
    const campos = Object.entries(c.campos);
    await db.runAsync(`UPDATE entrada SET ${campos.map(([k]) => `${k} = ?`).join(', ')} WHERE id = ?;`, [...campos.map(([, v]) => v), c.id]);
  }
}

export async function reaplicarCorrecciones(db: Db): Promise<void> {
  await aplicarCorrecciones(db, paqueteDeTexto(await leerMeta(db, CLAVE_PAQUETE)));
}

export interface Cambio {
  /** Cuántas frases no estaban antes (corregir una no cuenta). */
  nuevas: number;
  /** Los medios que ya nadie usa: los de las frases retiradas y los que cambiaron de archivo. */
  sobran: string[];
}

type FilaMedios = { id: number; revisar: number; audio_en: string | null; audio_es: string | null; imagen: string | null };

/**
 * Cambia al paquete nuevo en una sola transacción. Una frase que ya no viene se esconde (`revisar`) y pierde texto,
 * crédito, audio e imagen, pero su fila se queda: de ella cuelga el avance de quien la estudió.
 */
export async function aplicarPaquete(paquete: PaqueteComunidad, texto: string): Promise<Cambio> {
  const db = await getDb();
  const cambio: Cambio = { nuevas: 0, sobran: [] };
  await db.withTransactionAsync(async () => {
    const anterior = paqueteDeTexto(await leerMeta(db, CLAVE_PAQUETE));
    const antes = await db.getAllAsync<FilaMedios>('SELECT id, revisar, audio_en, audio_es, imagen FROM entrada WHERE id >= ?;', [ID_COMUNIDAD]);
    const visibles = new Set(antes.filter((f) => f.revisar === 0).map((f) => f.id));
    const vigentes = new Set(paquete.frases.map((f) => f.id));

    for (const f of paquete.frases) {
      const fila = filaDeFrase(f);
      const columnas = Object.keys(fila);
      await db.runAsync(
        `INSERT INTO entrada (${columnas.join(', ')}) VALUES (${columnas.map(() => '?').join(', ')})
         ON CONFLICT(id) DO UPDATE SET ${columnas.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ')};`,
        Object.values(fila)
      );
    }
    for (const id of visibles) {
      if (vigentes.has(id)) continue;
      await db.runAsync(
        `UPDATE entrada SET revisar = 1, phrase = '', phrase_tts = '', spanish = '', spanish_main = '', es_neutro = '', note = NULL,
                credito = NULL, audio_en = '', audio_es = NULL, imagen = NULL WHERE id = ?;`,
        [id]
      );
    }

    await aplicarCorrecciones(db, paquete);
    // Una corrección que ya no viene (o un campo suyo): el texto del APK vuelve al resembrar en el siguiente arranque.
    const claves = (p: PaqueteComunidad | null) => (p?.correcciones ?? []).flatMap((c) => Object.keys(c.campos).map((k) => `${c.id}.${k}`));
    const siguen = new Set(claves(paquete));
    if (claves(anterior).some((c) => !siguen.has(c))) await guardarMeta(db, CLAVE_CATALOGO, '');

    await guardarMeta(db, CLAVE_PAQUETE, texto);
    const enUso = new Set(mediosDelPaquete(paquete));
    const viejos = [...antes.flatMap(mediosDeFrase), ...(anterior?.correcciones ?? []).flatMap((c) => c.campos.audio_es ?? [])];
    cambio.sobran = [...new Set(viejos)].filter((r) => !enUso.has(r));
    cambio.nuevas = paquete.frases.filter((f) => !visibles.has(f.id)).length;
  });
  return cambio;
}

/** Cada audio (con su lento) e imagen que el paquete necesita en el teléfono, sin los que aún no se generan. */
export function mediosDelPaquete(p: PaqueteComunidad): string[] {
  const faltan = new Set(p.pendientes);
  const todos = [...p.frases.flatMap(mediosDeFrase), ...p.correcciones.flatMap((c) => c.campos.audio_es ?? [])];
  return [...new Set(todos)].filter((r) => !faltan.has(r));
}

/** Cuántas frases de la comunidad hay para esta persona, con su Modo limpio y sus niveles. */
export async function contarComunidad(usuarioId: number, filter: ContentFilter): Promise<{ total: number; vistas: number; dominadas: number }> {
  const db = await getDb();
  const f = buildFilter(filter);
  const fila = await db.getFirstAsync<{ total: number; vistas: number; dominadas: number }>(
    `SELECT COUNT(*) AS total, COUNT(t.entry_id) AS vistas, COALESCE(SUM(t.dominada), 0) AS dominadas
       FROM entrada e LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
      WHERE ${f.sql} AND e.id >= ?;`,
    [usuarioId, ...f.args, ID_COMUNIDAD]
  );
  return fila ?? { total: 0, vistas: 0, dominadas: 0 };
}

/**
 * Nuevas de la comunidad: primero las de `salieronHoy` que siguen sin contestar y luego de la más nueva a la más vieja.
 * Trae `porDia` además de las de hoy; cuántas entran lo decide `elegirComunidad`.
 */
function consultaNuevasComunidad(usuarioId: number, filter: ContentFilter, salieronHoy: readonly number[], porDia: number): Consulta {
  const f = buildFilter(filter);
  return {
    sql: `SELECT e.* FROM entrada e
            LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
           WHERE ${f.sql} AND e.id >= ${ID_COMUNIDAD} AND t.ultimo_repaso IS NULL
           ORDER BY e.id IN (SELECT value FROM json_each(?)) DESC, e.fecha DESC, e.id DESC
           LIMIT ?;`,
    params: [usuarioId, ...f.args, JSON.stringify(salieronHoy), salieronHoy.length + porDia],
  };
}

/** Las que ya salieron hoy como nuevas (rutina o Estudiar), por usuario: `{ dia, ids }` en `ajuste`. */
const CLAVE_HOY = 'comunidadHoy';

async function salieronHoy(db: Db, usuarioId: number, dia: string): Promise<number[]> {
  const fila = await db.getFirstAsync<{ valor: string }>('SELECT valor FROM ajuste WHERE usuario_id = ? AND clave = ?;', [usuarioId, CLAVE_HOY]);
  if (!fila) return [];
  try {
    const v = JSON.parse(fila.valor) as { dia?: string; ids?: number[] };
    return v.dia === dia && Array.isArray(v.ids) ? v.ids : [];
  } catch {
    return [];
  }
}

/**
 * Las nuevas de la comunidad para una sesión, que se suman a las de siempre: las que hoy ya salieron y se quedaron sin
 * contestar, y otras hasta llegar al tope del día, de la más nueva a la más vieja. Las deja anotadas como salidas hoy.
 */
export async function tomarNuevasComunidad(
  usuarioId: number,
  filter: ContentFilter,
  now = Date.now()
): Promise<{ entry: Entry; state: CardState }[]> {
  const db = await getDb();
  const dia = dayKey(now);
  const hoy = await salieronHoy(db, usuarioId, dia);
  const porDia = paqueteDeTexto(await leerMeta(db, CLAVE_PAQUETE))?.porDia ?? 0;
  if (porDia === 0) return [];
  const q = consultaNuevasComunidad(usuarioId, filter, hoy, porDia);
  const filas = await db.getAllAsync<EntryRow>(q.sql, q.params);
  const elegidas = elegirComunidad(filas, hoy, porDia);
  const ids = [...new Set([...hoy, ...elegidas.map((f) => f.id)])];
  if (ids.length > hoy.length) {
    await db.runAsync(
      `INSERT INTO ajuste (usuario_id, clave, valor) VALUES (?, ?, ?)
       ON CONFLICT(usuario_id, clave) DO UPDATE SET valor = excluded.valor;`,
      [usuarioId, CLAVE_HOY, JSON.stringify({ dia, ids })]
    );
  }
  return elegidas.map((f) => ({ entry: toEntry(f), state: newCardState(f.id) }));
}

/** Cuántas de las que salieron hoy ya se contestaron: no gastan el cupo de nuevas del catálogo. */
export async function comunidadContestadaHoy(usuarioId: number, now = Date.now()): Promise<number> {
  const db = await getDb();
  const ids = await salieronHoy(db, usuarioId, dayKey(now));
  const fila = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM tarjeta WHERE usuario_id = ? AND ultimo_repaso IS NOT NULL AND entry_id IN (SELECT value FROM json_each(?));',
    [usuarioId, JSON.stringify(ids)]
  );
  return fila?.n ?? 0;
}
