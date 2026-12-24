/** Los minutos de la conversación de voz de una persona, en segundos. Los números llegan de config/voz.ts. */
export type PlanVoz = 'prueba' | 'suscrito';

export interface SaldoVoz {
  plan: PlanVoz;
  usadosSeg: number;
  disponiblesSeg: number;
  /** Cuándo se reinicia el mes (ms epoch). La prueba no se reinicia nunca: null. */
  reinicioEn: number | null;
}

export interface ReglasVoz {
  minutosIncluidosMes: number;
  minutosPrueba: number;
  zonaHorariaMinutos: number;
  avisoPocosSeg: number;
}

/** El próximo día 1 a las 00:00 en la zona de la cuenta (ms epoch). */
export function proximoReinicio(ahora: number, r: ReglasVoz): number {
  const offset = r.zonaHorariaMinutos * 60_000;
  const local = new Date(ahora + offset);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1) - offset;
}

/** Quien nunca ha hablado: la prueba completa, una sola vez. */
export function saldoInicial(r: ReglasVoz): SaldoVoz {
  return { plan: 'prueba', usadosSeg: 0, disponiblesSeg: r.minutosPrueba * 60, reinicioEn: null };
}

/** Un suscriptor cuyo mes ya pasó vuelve a tener sus minutos del mes. La prueba no se renueva. */
export function saldoAlDia(s: SaldoVoz, ahora: number, r: ReglasVoz): SaldoVoz {
  if (s.plan !== 'suscrito' || s.reinicioEn === null || ahora < s.reinicioEn) return s;
  return { plan: 'suscrito', usadosSeg: 0, disponiblesSeg: r.minutosIncluidosMes * 60, reinicioEn: proximoReinicio(ahora, r) };
}

/** The Worker is who really charges: what it says is left replaces what the phone had written down. */
export function conSaldoServidor(local: SaldoVoz, servidor: { plan: PlanVoz; disponibleSeg: number; reinicioMs: number | null }): SaldoVoz {
  return {
    plan: servidor.plan,
    usadosSeg: local.usadosSeg,
    disponiblesSeg: Math.max(0, Math.floor(servidor.disponibleSeg)),
    reinicioEn: servidor.reinicioMs,
  };
}

export const minutosRestantes = (s: SaldoVoz): number => Math.floor(s.disponiblesSeg / 60);
export const sinMinutos = (s: SaldoVoz): boolean => s.disponiblesSeg <= 0;
export const pocosMinutos = (s: SaldoVoz, r: ReglasVoz): boolean => s.disponiblesSeg > 0 && s.disponiblesSeg < r.avisoPocosSeg;
