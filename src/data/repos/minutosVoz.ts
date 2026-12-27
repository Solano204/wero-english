import { VOZ } from '@/config/voz';
import { esTablaInexistente, getDb } from '@/data/cliente';
import { saldoAlDia, saldoInicial, type ModoVoz, type SaldoVoz } from '@/domain/minutosVoz';
import { paramsDescontar, paramsGuardarMinutos, saldoDeFila, sqlMinutos, type FilaMinutos } from './minutosVozSql';

/**
 * Los minutos de voz guardados en el teléfono (migraciones v16 y v20: una bolsa por modo en la prueba gratis). Si la
 * migración no corrió, se lee el saldo inicial y guardar no hace nada: el Worker es quien de verdad cobra y corta.
 */
async function leerBolsa(usuarioId: number, modo: ModoVoz, ahora: number): Promise<SaldoVoz> {
  const sql = sqlMinutos(modo);
  try {
    const db = await getDb();
    const fila = await db.getFirstAsync<FilaMinutos>(sql.leer, [usuarioId]);
    if (!fila) return saldoInicial(VOZ, modo);
    const guardado = saldoDeFila(fila);
    const alDia = saldoAlDia(guardado, ahora, VOZ);
    if (alDia !== guardado) await db.runAsync(sql.guardar, paramsGuardarMinutos(usuarioId, alDia, ahora));
    return alDia;
  } catch (e) {
    if (esTablaInexistente(e)) return saldoInicial(VOZ, modo);
    throw e;
  }
}

/** With a paid plan both modes spend the month's minutes, kept in the free-talk bag. */
export async function leerMinutos(usuarioId: number, modo: ModoVoz = 'libre', ahora = Date.now()): Promise<SaldoVoz> {
  const libre = await leerBolsa(usuarioId, 'libre', ahora);
  return modo === 'libre' || libre.plan === 'suscrito' ? libre : leerBolsa(usuarioId, modo, ahora);
}

export async function guardarMinutos(usuarioId: number, saldo: SaldoVoz, modo: ModoVoz = 'libre', ahora = Date.now()): Promise<void> {
  try {
    const db = await getDb();
    const bolsa = saldo.plan === 'suscrito' ? 'libre' : modo;
    await db.runAsync(sqlMinutos(bolsa).guardar, paramsGuardarMinutos(usuarioId, saldo, ahora));
  } catch (e) {
    if (esTablaInexistente(e)) return;
    throw e;
  }
}

/** Descuenta lo hablado. Si aún no hay fila (primera sesión), parte del saldo inicial. */
export async function descontarMinutos(usuarioId: number, segundos: number, modo: ModoVoz = 'libre', ahora = Date.now()): Promise<SaldoVoz> {
  try {
    const db = await getDb();
    const bolsa = (await leerBolsa(usuarioId, 'libre', ahora)).plan === 'suscrito' ? 'libre' : modo;
    const sql = sqlMinutos(bolsa);
    const existe = await db.getFirstAsync<FilaMinutos>(sql.leer, [usuarioId]);
    if (!existe) await db.runAsync(sql.guardar, paramsGuardarMinutos(usuarioId, saldoInicial(VOZ, bolsa), ahora));
    await db.runAsync(sql.descontar, paramsDescontar(usuarioId, segundos, ahora));
    return await leerBolsa(usuarioId, bolsa, ahora);
  } catch (e) {
    if (esTablaInexistente(e)) return saldoInicial(VOZ, modo);
    throw e;
  }
}
