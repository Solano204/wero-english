import { getDb } from '@/data/cliente';

/** La tabla `medio_descargado`: los medios bajados de R2 (la descarga vive en services/media.ts). Es del teléfono, no de un usuario. */

export interface ResumenMedios {
  archivos: number;
  bytes: number;
}

export async function registrarMedio(ruta: string, bytes: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO medio_descargado (ruta, bytes, descargado_en) VALUES (?,?,?)
     ON CONFLICT(ruta) DO UPDATE SET bytes = excluded.bytes, descargado_en = excluded.descargado_en;`,
    [ruta, bytes, Date.now()]
  );
}

/** Muchos de una vez, los que salieron de un paquete. */
export async function registrarMedios(medios: readonly { ruta: string; bytes: number }[]): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO medio_descargado (ruta, bytes, descargado_en)
       SELECT json_extract(value, '$.ruta'), json_extract(value, '$.bytes'), ? FROM json_each(?) WHERE true
     ON CONFLICT(ruta) DO UPDATE SET bytes = excluded.bytes, descargado_en = excluded.descargado_en;`,
    [Date.now(), JSON.stringify(medios)]
  );
}

export async function resumenMedios(): Promise<ResumenMedios> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ archivos: number; bytes: number | null }>(
    'SELECT COUNT(*) AS archivos, SUM(bytes) AS bytes FROM medio_descargado;'
  );
  return { archivos: row?.archivos ?? 0, bytes: row?.bytes ?? 0 };
}

export async function rutasDescargadas(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ ruta: string }>('SELECT ruta FROM medio_descargado;');
  return rows.map((r) => r.ruta);
}

/** Todos, o solo los de `rutas`. */
export async function olvidarMedios(rutas?: readonly string[]): Promise<void> {
  const db = await getDb();
  if (rutas) await db.runAsync('DELETE FROM medio_descargado WHERE ruta IN (SELECT value FROM json_each(?));', [JSON.stringify(rutas)]);
  else await db.runAsync('DELETE FROM medio_descargado;');
}
