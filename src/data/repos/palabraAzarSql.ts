/**
 * «Al azar» de «Practica una palabra», como SQL puro para probarlo en Node (scripts/check-palabra.mjs): palabras y
 * frases cortas de vida diaria. Primero van las del grupo que toca: de repaso (vistas y no dominadas) o nuevas (sin
 * estudiar); si no alcanzan, el otro; las dominadas, solo si no queda más. Nunca groserías, aunque Modo
 * limpio esté apagado, ni «ain't».
 */
import { PALABRA_MAX } from '@/domain/palabraVoz';
import { buildFilter } from './cola';

/** Con cuántas palabras una frase todavía es corta. */
const MAX_PALABRAS = 3;
/** Las que se piden de una vez: hasta 20 pueden ser de las últimas (SIN_REPETIR) y alguna no se puede practicar. */
const CANDIDATAS = 40;

export function consultaAzar(usuarioId: number, repaso = false): { sql: string; params: (string | number)[] } {
  const f = buildFilter({ modoLimpio: true, niveles: [], soloDiario: true });
  return {
    sql: `SELECT e.phrase, (t.ultimo_repaso IS NOT NULL AND t.dominada = 0) AS repaso
            FROM entrada e
            LEFT JOIN tarjeta t ON t.entry_id = e.id AND t.usuario_id = ?
           WHERE ${f.sql} AND e.tipo != 'regla_fonetica'
             AND e.word_count <= ? AND length(e.phrase) <= ?
             AND lower(replace(e.phrase, '’', '''')) NOT LIKE '%ain''t%'
           ORDER BY CASE WHEN t.ultimo_repaso IS NULL THEN 1 WHEN t.dominada = 0 THEN ${repaso ? 0 : 2} ELSE 3 END, RANDOM()
           LIMIT ?;`,
    params: [usuarioId, ...f.args, MAX_PALABRAS, PALABRA_MAX, CANDIDATAS],
  };
}
