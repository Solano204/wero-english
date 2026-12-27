/**
 * Los minutos de la voz como SQL puro, sin nada de Expo, para que la misma consulta que corre en el teléfono se pruebe
 * en Node contra SQLite (scripts/check-minutos.mjs). Lo ejecuta repos/minutosVoz.ts.
 */
import type { ModoVoz, PlanVoz, SaldoVoz } from '@/domain/minutosVoz';

export const SQL_LEER_MINUTOS =
  'SELECT plan, usados_seg, disponibles_seg, reinicio_en, minutos_mes FROM minutos_voz WHERE usuario_id = ?;';

/** El saldo completo (del Worker o el del reinicio del mes) reemplaza al que hubiera. */
export const SQL_GUARDAR_MINUTOS = `INSERT INTO minutos_voz (usuario_id, plan, usados_seg, disponibles_seg, reinicio_en, actualizado_en, minutos_mes)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (usuario_id) DO UPDATE SET
    plan = excluded.plan, usados_seg = excluded.usados_seg, disponibles_seg = excluded.disponibles_seg,
    reinicio_en = excluded.reinicio_en, actualizado_en = excluded.actualizado_en, minutos_mes = excluded.minutos_mes;`;

/** Descuenta lo hablado sin pasar de lo disponible (SQLite evalúa cada SET con los valores de antes). */
export const SQL_DESCONTAR_MINUTOS = `UPDATE minutos_voz
  SET usados_seg = usados_seg + MIN(?, disponibles_seg),
      disponibles_seg = MAX(0, disponibles_seg - ?),
      actualizado_en = ?
  WHERE usuario_id = ?;`;

/** The same three queries on the bag of each mode. */
export const sqlMinutos = (modo: ModoVoz): { leer: string; guardar: string; descontar: string } => {
  const en = (sql: string): string => (modo === 'palabra' ? sql.replace('minutos_voz', 'minutos_palabra') : sql);
  return { leer: en(SQL_LEER_MINUTOS), guardar: en(SQL_GUARDAR_MINUTOS), descontar: en(SQL_DESCONTAR_MINUTOS) };
};

export interface FilaMinutos {
  plan: string;
  usados_seg: number;
  disponibles_seg: number;
  reinicio_en: number | null;
  minutos_mes: number | null;
}

export const saldoDeFila = (f: FilaMinutos): SaldoVoz => ({
  plan: (f.plan === 'suscrito' ? 'suscrito' : 'prueba') as PlanVoz,
  usadosSeg: f.usados_seg,
  disponiblesSeg: f.disponibles_seg,
  reinicioEn: f.reinicio_en,
  ...(f.minutos_mes === null ? {} : { minutosMes: f.minutos_mes }),
});

export const paramsGuardarMinutos = (usuarioId: number, s: SaldoVoz, ahora: number): (string | number | null)[] => [
  usuarioId,
  s.plan,
  Math.max(0, Math.round(s.usadosSeg)),
  Math.max(0, Math.round(s.disponiblesSeg)),
  s.reinicioEn,
  ahora,
  s.minutosMes ?? null,
];

/** The real seconds, as the Worker charges them: rounding each 10.003 s stretch up charged 11 and ended the trial 19 s early. */
export const paramsDescontar = (usuarioId: number, segundos: number, ahora: number): number[] => {
  const seg = Math.max(0, segundos);
  return [seg, seg, ahora, usuarioId];
};
