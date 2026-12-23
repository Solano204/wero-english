import { VOZ } from '@/config/voz';
import { esTablaInexistente, getDb } from '@/data/cliente';
import { saldoAlDia, saldoInicial, type SaldoVoz } from '@/domain/minutosVoz';
import {
  SQL_DESCONTAR_MINUTOS,
  SQL_GUARDAR_MINUTOS,
  SQL_LEER_MINUTOS,
  paramsDescontar,
  paramsGuardarMinutos,
  saldoDeFila,
  type FilaMinutos,
} from './minutosVozSql';

/**
 * Los minutos de voz guardados en el teléfono (migración v16). Si la migración no corrió, se lee el saldo inicial y
 * guardar no hace nada: el Worker es quien de verdad cobra y corta.
 */
export async function leerMinutos(usuarioId: number, ahora = Date.now()): Promise<SaldoVoz> {
  try {
    const db = await getDb();
    const fila = await db.getFirstAsync<FilaMinutos>(SQL_LEER_MINUTOS, [usuarioId]);
    if (!fila) return saldoInicial(VOZ);
    const guardado = saldoDeFila(fila);
    const alDia = saldoAlDia(guardado, ahora, VOZ);
    if (alDia !== guardado) await db.runAsync(SQL_GUARDAR_MINUTOS, paramsGuardarMinutos(usuarioId, alDia, ahora));
    return alDia;
  } catch (e) {
    if (esTablaInexistente(e)) return saldoInicial(VOZ);
    throw e;
  }
}

export async function guardarMinutos(usuarioId: number, saldo: SaldoVoz, ahora = Date.now()): Promise<void> {
  try {
    const db = await getDb();
    await db.runAsync(SQL_GUARDAR_MINUTOS, paramsGuardarMinutos(usuarioId, saldo, ahora));
  } catch (e) {
    if (esTablaInexistente(e)) return;
    throw e;
  }
}

/** Descuenta lo hablado. Si aún no hay fila (primera sesión), parte del saldo inicial. */
export async function descontarMinutos(usuarioId: number, segundos: number, ahora = Date.now()): Promise<SaldoVoz> {
  try {
    const db = await getDb();
    const existe = await db.getFirstAsync<FilaMinutos>(SQL_LEER_MINUTOS, [usuarioId]);
    if (!existe) await db.runAsync(SQL_GUARDAR_MINUTOS, paramsGuardarMinutos(usuarioId, saldoInicial(VOZ), ahora));
    await db.runAsync(SQL_DESCONTAR_MINUTOS, paramsDescontar(usuarioId, segundos, ahora));
    return await leerMinutos(usuarioId, ahora);
  } catch (e) {
    if (esTablaInexistente(e)) return saldoInicial(VOZ);
    throw e;
  }
}
