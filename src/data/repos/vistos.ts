import { esTablaInexistente, getDb } from '@/data/cliente';
import {
  SQL_GUARDAR_HABLADO,
  SQL_LEER_VISTOS,
  SQL_MARCAR_VISTO,
  SQL_SUMAR_HABLADO,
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

/** Lo hablado en una conversación. Se puede guardar varias veces mientras corre: siempre el total, no lo nuevo. */
export async function guardarHablado(usuarioId: number, conversacion: { inicio: number; segundos: number; frases: number }): Promise<void> {
  try {
    const db = await getDb();
    await db.runAsync(SQL_GUARDAR_HABLADO, [usuarioId, conversacion.inicio, Math.max(0, Math.round(conversacion.segundos)), conversacion.frases]);
  } catch (e) {
    if (!esTablaInexistente(e)) throw e;
  }
}

/** Segundos y frases dichas con Wero desde esa fecha (ms). */
export async function getHablado(usuarioId: number, desde: number): Promise<{ segundos: number; frases: number }> {
  try {
    const db = await getDb();
    return (await db.getFirstAsync<{ segundos: number; frases: number }>(SQL_SUMAR_HABLADO, [usuarioId, desde])) ?? { segundos: 0, frases: 0 };
  } catch (e) {
    if (esTablaInexistente(e)) return { segundos: 0, frases: 0 };
    throw e;
  }
}
