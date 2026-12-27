import { leerMinutos } from '@/data/repos/minutosVoz';
import { saldoServidor } from '@/services/conversacionVoz';

/** Is this account on a paid plan? The Worker says it; without an answer, what the phone last knew counts. */
export async function tienePlan(usuarioId: number, sub: string | null): Promise<boolean> {
  const plan = (await saldoServidor(undefined, sub))?.plan ?? (await leerMinutos(usuarioId).catch(() => null))?.plan;
  return plan === 'suscrito';
}
