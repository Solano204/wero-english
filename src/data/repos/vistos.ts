import { getDb } from '@/data/cliente';
import {
  SQL_LEER_VISTOS,
  SQL_MARCAR_VISTO,
  avanceDeClips,
  itemLinea,
  type AvanceClip,
  type ModuloVisto,
} from './vistosSql';

export type { AvanceClip } from './vistosSql';

/** Qué temas y clips ya vio y cuánto ha hablado con Wero. Todo en el teléfono; se cuenta desde esta versión. */

interface FilaVisto {
  item_id: string;
  visto_en: number;
}

async function marcar(usuarioId: number, modulo: ModuloVisto, itemId: string, ahora: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(SQL_MARCAR_VISTO, [usuarioId, modulo, itemId, ahora]);
}

async function leer(usuarioId: number, modulo: ModuloVisto): Promise<FilaVisto[]> {
  const db = await getDb();
  return db.getAllAsync<FilaVisto>(SQL_LEER_VISTOS, [usuarioId, modulo]);
}

export const marcarTemaVisto = (usuarioId: number, temaId: string, ahora = Date.now()): Promise<void> =>
  marcar(usuarioId, 'gramatica', temaId, ahora);

export async function getTemasVistos(usuarioId: number): Promise<ReadonlySet<string>> {
  return new Set((await leer(usuarioId, 'gramatica')).map((f) => f.item_id));
}

/** Llegó a esta línea del clip (desde 1). Con la última, el clip queda visto. */
export async function marcarLineaClip(usuarioId: number, clipId: string, linea: number, total: number, ahora = Date.now()): Promise<void> {
  await marcar(usuarioId, 'clip-linea', itemLinea(clipId, linea), ahora);
  if (linea >= total) await marcar(usuarioId, 'clip', clipId, ahora);
}

export async function getAvanceClips(usuarioId: number): Promise<ReadonlyMap<string, AvanceClip>> {
  const [lineas, terminados] = await Promise.all([leer(usuarioId, 'clip-linea'), leer(usuarioId, 'clip')]);
  return avanceDeClips(lineas, terminados);
}
