import { esTablaInexistente, getDb } from '@/data/cliente';
import {
  SQL_REGISTRAR_EJERCICIO,
  SQL_RESULTADOS_TEMA,
  paramsRegistrar,
  resultadosDeFilas,
  type ResultadoEjercicio,
} from './ejerciciosGramaticaSql';

/** Los resultados guardados de un tema. Sin la migración v17 se lee como «nada comprobado» y no truena la pantalla. */
export async function resultadosDelTema(usuarioId: number, temaId: string): Promise<Map<number, ResultadoEjercicio>> {
  try {
    const db = await getDb();
    return resultadosDeFilas(await db.getAllAsync<{ indice: number; resuelto: number; intentos: number }>(SQL_RESULTADOS_TEMA, [usuarioId, temaId]));
  } catch (e) {
    if (esTablaInexistente(e)) return new Map();
    throw e;
  }
}

export async function registrarEjercicio(usuarioId: number, temaId: string, indice: number, resuelto: boolean, ahora = Date.now()): Promise<void> {
  const db = await getDb();
  await db.runAsync(SQL_REGISTRAR_EJERCICIO, paramsRegistrar(usuarioId, temaId, indice, resuelto, ahora));
}
