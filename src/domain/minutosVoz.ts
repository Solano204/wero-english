/** Los minutos de la conversación de voz de una persona, en segundos. Los números llegan de config/voz.ts. */
export type PlanVoz = 'prueba' | 'suscrito';

/** Plática libre o «Practica una palabra»: en la prueba gratis cada uno tiene su bolsa; un plan de paga las comparte. */
export type ModoVoz = 'libre' | 'palabra';

export interface SaldoVoz {
  plan: PlanVoz;
  usadosSeg: number;
  disponiblesSeg: number;
  /** Cuándo se reinicia el mes (ms epoch). La prueba no se reinicia nunca: null. */
  reinicioEn: number | null;
  /** Los minutos de su plan. Falta si el Worker todavía no los ha dicho: se toman los del Básico. */
  minutosMes?: number;
  /** false: canceló, y el plan se acaba en `reinicioEn` en vez de renovarse. */
  renueva?: boolean;
}

export interface ReglasVoz {
  minutosIncluidosMes: number;
  minutosPrueba: number;
  minutosPruebaPalabra: number;
  zonaHorariaMinutos: number;
  avisoPocosSeg: number;
}

/** El próximo día 1 a las 00:00 en la zona de la cuenta (ms epoch). */
export function proximoReinicio(ahora: number, r: ReglasVoz): number {
  const offset = r.zonaHorariaMinutos * 60_000;
  const local = new Date(ahora + offset);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1) - offset;
}

/** Cuántos minutos tiene en total: los del plan, o los de la prueba de ese modo. */
export const minutosDelPlan = (plan: PlanVoz, r: ReglasVoz, modo: ModoVoz = 'libre', delPlan = r.minutosIncluidosMes): number =>
  plan === 'suscrito' ? delPlan : modo === 'palabra' ? r.minutosPruebaPalabra : r.minutosPrueba;

/** Quien nunca ha hablado: la prueba completa, una sola vez. */
export function saldoInicial(r: ReglasVoz, modo: ModoVoz = 'libre'): SaldoVoz {
  return { plan: 'prueba', usadosSeg: 0, disponiblesSeg: minutosDelPlan('prueba', r, modo) * 60, reinicioEn: null };
}

/** Un suscriptor cuyo mes ya pasó vuelve a tener sus minutos del mes. La prueba no se renueva. */
export function saldoAlDia(s: SaldoVoz, ahora: number, r: ReglasVoz): SaldoVoz {
  if (s.plan !== 'suscrito' || s.reinicioEn === null || ahora < s.reinicioEn) return s;
  const { minutosMes = r.minutosIncluidosMes } = s;
  return { ...s, usadosSeg: 0, disponiblesSeg: minutosMes * 60, reinicioEn: proximoReinicio(ahora, r) };
}

/** The Worker is who really charges: what it says is left replaces what the phone had written down. */
export function conSaldoServidor(local: SaldoVoz, servidor: { plan: PlanVoz; disponibleSeg: number; reinicioMs: number | null; minutosMes?: number; renueva?: boolean }): SaldoVoz {
  return {
    plan: servidor.plan,
    usadosSeg: local.usadosSeg,
    disponiblesSeg: Math.max(0, Math.floor(servidor.disponibleSeg)),
    reinicioEn: servidor.reinicioMs,
    ...(typeof servidor.minutosMes === 'number' ? { minutosMes: servidor.minutosMes } : {}),
    ...(typeof servidor.renueva === 'boolean' ? { renueva: servidor.renueva } : {}),
  };
}

export const minutosRestantes = (s: SaldoVoz): number => Math.floor(s.disponiblesSeg / 60);
export const sinMinutos = (s: SaldoVoz): boolean => s.disponiblesSeg <= 0;
export const pocosMinutos = (s: SaldoVoz, r: ReglasVoz): boolean => s.disponiblesSeg > 0 && s.disponiblesSeg < r.avisoPocosSeg;
