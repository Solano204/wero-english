import { getDb } from '@/data/cliente';
import { primeraPracticable } from '@/domain/palabraVoz';
import { consultaAzar } from './palabraAzarSql';

/** Una palabra o frase corta del Vocabulario para practicar con Wero, distinta de la que ya está escrita. */
export async function palabraAlAzar(usuarioId: number, actual: string): Promise<string | null> {
  const q = consultaAzar(usuarioId);
  const filas = await (await getDb()).getAllAsync<{ phrase: string }>(q.sql, q.params);
  return primeraPracticable(filas.map((f) => f.phrase), actual);
}
