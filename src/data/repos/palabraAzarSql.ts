/**
 * «Al azar» de «Practica una palabra», como SQL puro para probarlo en Node (scripts/check-palabra.mjs): palabras y
 * frases cortas de vida diaria, primero las que ya se estudiaron y todavía no se dominan. Nunca groserías, aunque Modo
 * limpio esté apagado, ni «ain't».
 */
import { PALABRA_MAX } from '@/domain/palabraVoz';
import { buildFilter } from './cola';

/** Con cuántas palabras una frase todavía es corta. */
const MAX_PALABRAS = 3;
/** Las que se piden de una vez: alguna trae números o signos y no se puede practicar. */
const CANDIDATAS = 40;

export function consultaAzar(usuarioId: number): { sql: string; params: (string | number)[] } {
  const f = buildFilter({ modoLimpio: true, niveles: [], soloDiario: true });
  return {
    sql: `SELECT e.phrase
            FROM entrada e
            LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
           WHERE ${f.sql} AND e.tipo != 'regla_fonetica'
             AND e.word_count <= ? AND length(e.phrase) <= ?
             AND lower(replace(e.phrase, '’', '''')) NOT LIKE '%ain''t%'
           ORDER BY (t.ultimo_repaso IS NOT NULL AND t.dominada = 0) DESC, RANDOM()
           LIMIT ?;`,
    params: [usuarioId, ...f.args, MAX_PALABRAS, PALABRA_MAX, CANDIDATAS],
  };
}
