import { etiquetaDia } from './hablar';
import { minutosRestantes, sinMinutos, type SaldoVoz } from './minutosVoz';

/** La conversación de voz con Wero: en qué punto está la pantalla y qué se le dice a la persona. */

export type MotivoCierre = 'sin_minutos' | 'tope_global';

export type EstadoConversacion =
  | { tipo: 'no_disponible' }
  | { tipo: 'lista' }
  | { tipo: 'conectando' }
  | { tipo: 'hablando' }
  | { tipo: 'cerrada'; motivo: MotivoCierre };

export interface PrecioVoz {
  precioMensualMxn: number;
  minutosIncluidosMes: number;
  minutosPrueba: number;
}

/** Sin minutos manda sobre todo: aunque el servicio no esté listo, lo primero es decir que se acabaron. */
export function estadoInicial(saldo: SaldoVoz, servicioListo: boolean): EstadoConversacion {
  if (sinMinutos(saldo)) return { tipo: 'cerrada', motivo: 'sin_minutos' };
  return servicioListo ? { tipo: 'lista' } : { tipo: 'no_disponible' };
}

/** Tras descontar lo hablado: si se acabó, la conversación se cierra. */
export function trasDescontar(estado: EstadoConversacion, saldo: SaldoVoz): EstadoConversacion {
  return estado.tipo === 'hablando' && sinMinutos(saldo) ? { tipo: 'cerrada', motivo: 'sin_minutos' } : estado;
}

export function textoMinutos(saldo: SaldoVoz): string {
  if (sinMinutos(saldo)) return 'Sin minutos';
  if (saldo.disponiblesSeg < 60) return `Te quedan ${saldo.disponiblesSeg} s`;
  const min = minutosRestantes(saldo);
  return `Te quedan ${min} ${min === 1 ? 'minuto' : 'minutos'}`;
}

export function textoPlan(saldo: SaldoVoz, p: PrecioVoz): string {
  return saldo.plan === 'suscrito' ? `${p.minutosIncluidosMes} minutos al mes` : `Prueba gratis de ${p.minutosPrueba} minutos, una sola vez`;
}

export function textoCierre(motivo: MotivoCierre, saldo: SaldoVoz, p: PrecioVoz, ahora: number): { titulo: string; cuerpo: string } {
  if (motivo === 'tope_global') {
    return { titulo: 'Wero descansa por hoy', cuerpo: 'La conversación de voz no está disponible por ahora. Tus minutos no se gastaron.' };
  }
  if (saldo.plan === 'suscrito' && saldo.reinicioEn !== null) {
    return {
      titulo: 'Se acabaron tus minutos del mes',
      cuerpo: `Tus ${p.minutosIncluidosMes} minutos vuelven el ${etiquetaDia(saldo.reinicioEn, ahora)}.`,
    };
  }
  return {
    titulo: 'Se acabó tu prueba gratis',
    cuerpo: `Con la suscripción de ${p.precioMensualMxn} pesos al mes tienes ${p.minutosIncluidosMes} minutos para hablar con Wero cada mes.`,
  };
}
