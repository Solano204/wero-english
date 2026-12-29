import { getDb } from '@/data/cliente';
import { guardarUltimasAlAzar, leerUltimasAlAzar } from '@/data/local/ultimasAlAzar';
import { conUltima, elegirAlAzar, tocaRepaso } from '@/domain/palabraVoz';
import { consultaAzar } from './palabraAzarSql';

/** One at a time: two quick taps would read the same last ones and could give the same phrase. */
let anterior: Promise<unknown> = Promise.resolve();

async function sacar(usuarioId: number, actual: string): Promise<string | null> {
  const ultimas = await leerUltimasAlAzar(usuarioId);
  const q = consultaAzar(usuarioId, tocaRepaso(ultimas));
  const filas = await (await getDb()).getAllAsync<{ phrase: string; repaso: number }>(q.sql, q.params);
  const elegida = elegirAlAzar(filas, actual, ultimas);
  if (elegida) await guardarUltimasAlAzar(usuarioId, conUltima(ultimas, elegida));
  return elegida?.frase ?? null;
}

/**
 * Una palabra o frase corta del Vocabulario para practicar con Wero: distinta de la que ya está escrita y de las últimas
 * 20 de la cuenta, y 1 de repaso por cada 2 nuevas.
 */
export function palabraAlAzar(usuarioId: number, actual: string): Promise<string | null> {
  const esta = anterior.then(() => sacar(usuarioId, actual));
  anterior = esta.catch(() => null);
  return esta;
}
