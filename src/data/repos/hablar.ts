import { esTablaInexistente, getDb } from '@/data/cliente';
import {
  SQL_INSERTAR_INTENTO,
  SQL_LISTAR_INTENTOS,
  SQL_RECORTAR_INTENTOS,
  SQL_SOLTAR_GRABACIONES,
  intentoDeFila,
  paramsInsertarIntento,
  paramsRecortar,
  type FilaIntento,
  type IntentoHablar,
} from './hablarSql';

export type { IntentoHablar } from './hablarSql';

/**
 * El historial de Hablar: cada intento con lo que se oyó, la frase que tocaba, si acertó y cuándo. Se guardan los
 * últimos 200 por usuario. Si la migración v15 no corrió (falla visible en Diagnóstico), se lee como historial vacío
 * y guardar no hace nada: la práctica sigue funcionando sin historial.
 */
export async function listarIntentos(usuarioId: number): Promise<IntentoHablar[]> {
  try {
    const db = await getDb();
    const filas = await db.getAllAsync<FilaIntento>(SQL_LISTAR_INTENTOS, [usuarioId]);
    return filas.map(intentoDeFila);
  } catch (e) {
    if (esTablaInexistente(e)) return [];
    throw e;
  }
}

export async function guardarIntento(
  usuarioId: number,
  intento: { frase: string; oido: string | null; acerto: boolean; fecha: number; grabacion?: string | null }
): Promise<void> {
  try {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      if (intento.grabacion) await db.runAsync(SQL_SOLTAR_GRABACIONES, [usuarioId]);
      await db.runAsync(SQL_INSERTAR_INTENTO, paramsInsertarIntento(usuarioId, intento));
      await db.runAsync(SQL_RECORTAR_INTENTOS, paramsRecortar(usuarioId));
    });
  } catch (e) {
    if (esTablaInexistente(e)) return;
    throw e;
  }
}
