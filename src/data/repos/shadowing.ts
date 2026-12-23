import { getDb } from '@/data/cliente';
import type { EntradaShadowing } from '@/domain/shadowing';
import { SQL_ENTRADAS_SHADOWING } from './shadowingSql';

/** Las frases del catálogo para shadowing, en orden al azar (uno nuevo cada vez que se entra). */
export async function entradasShadowing(): Promise<EntradaShadowing[]> {
  const db = await getDb();
  return db.getAllAsync<EntradaShadowing>(SQL_ENTRADAS_SHADOWING);
}
