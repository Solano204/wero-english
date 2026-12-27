import { etiquetaDia } from './hablar';
import { minutosRestantes, sinMinutos, type ModoVoz, type SaldoVoz } from './minutosVoz';
import type { ErrorConexion, MotivoFin } from './vozEnVivo';

/** La conversación de voz con Wero: en qué punto está la pantalla y qué se le dice a la persona. */

export type MotivoCierre = 'sin_minutos' | 'tope_global';

export type EstadoConversacion =
  | { tipo: 'no_disponible' }
  | { tipo: 'lista' }
  | { tipo: 'conectando' }
  | { tipo: 'hablando' }
  | { tipo: 'cerrada'; motivo: MotivoCierre };

export interface PrecioVoz {
  /** Del más barato al más caro. */
  planes: readonly { precioMxn: number; minutosMes: number }[];
  minutosIncluidosMes: number;
  minutosPrueba: number;
  minutosPruebaPalabra: number;
}

/** Cómo se llama cada modo en toda la app. */
export const NOMBRE_MODO: Record<ModoVoz, string> = { libre: 'Plática libre', palabra: 'Practica una palabra' };
export const otroModo = (modo: ModoVoz): ModoVoz => (modo === 'libre' ? 'palabra' : 'libre');

/** Sin minutos manda sobre todo: aunque el servicio no esté listo, lo primero es decir que se acabaron. */
export function estadoInicial(saldo: SaldoVoz, servicioListo: boolean): EstadoConversacion {
  if (sinMinutos(saldo)) return { tipo: 'cerrada', motivo: 'sin_minutos' };
  return servicioListo ? { tipo: 'lista' } : { tipo: 'no_disponible' };
}

/** Tras descontar lo hablado: si se acabó, la conversación se cierra. */
export function trasDescontar(estado: EstadoConversacion, saldo: SaldoVoz): EstadoConversacion {
  return estado.tipo === 'hablando' && sinMinutos(saldo) ? { tipo: 'cerrada', motivo: 'sin_minutos' } : estado;
}

/** Where the screen goes when opening fails: out of minutes closes it, no service says so, anything else lets you retry. */
export function trasFallar(error: ErrorConexion): EstadoConversacion {
  if (error === 'sin_minutos' || error === 'tope_global') return { tipo: 'cerrada', motivo: error };
  return error === 'no_disponible' ? { tipo: 'no_disponible' } : { tipo: 'lista' };
}

/** What to tell the person when it could not open and they can try again. Null: the state already says it. */
export function avisoDeError(error: ErrorConexion): string | null {
  if (error === 'sesion') return 'Vuelve a entrar con tu cuenta de Google para hablar con Wero.';
  if (error === 'otra_cuenta') return 'Elige la misma cuenta de Google con la que entraste a Wero.';
  if (error === 'microfono') return 'Wero necesita el micrófono. Dale permiso en los ajustes del teléfono.';
  if (error === 'ocupada') return 'Ya tienes una conversación abierta. Espera unos segundos y vuelve a intentar.';
  if (error === 'red') return 'No se pudo conectar. Revisa tu internet y vuelve a intentar.';
  return null;
}

/** What to tell the person when a conversation that was going ended on its own. Null: the closing card says it. */
export function avisoDeFin(motivo: MotivoFin): string | null {
  if (motivo === 'sin_minutos' || motivo === 'tope_global') return null;
  if (motivo === 'sesion_max') return 'Llegaste al máximo de una conversación. Puedes empezar otra.';
  return 'Se cortó la conversación. Puedes volver a empezar.';
}

const SIN_MINUTOS = 'Sin minutos';

export function textoMinutos(saldo: SaldoVoz): string {
  if (sinMinutos(saldo)) return SIN_MINUTOS;
  if (saldo.disponiblesSeg < 60) return `Te quedan ${Math.ceil(saldo.disponiblesSeg)} s`;
  const min = minutosRestantes(saldo);
  return `Te quedan ${min} ${min === 1 ? 'minuto' : 'minutos'}`;
}

export function textoPlan(saldo: SaldoVoz, p: PrecioVoz): string {
  return saldo.plan === 'suscrito' ? `${saldo.minutosMes ?? p.minutosIncluidosMes} minutos al mes` : `Prueba gratis, una sola vez: ${p.minutosPrueba} min de plática libre y ${p.minutosPruebaPalabra} de palabra`;
}

/** «unos 4 al día»: los minutos de un mes repartidos en sus días. */
export const minutosAlDia = (minutosMes: number): number => Math.round(minutosMes / DIAS_MES);
const DIAS_MES = 30;

export interface TextoCierre {
  titulo: string;
  cuerpo: string;
  /** Lo que queda escrito al encoger el aviso. */
  linea: string;
  /** Null: no hay plan que ofrecer (ya tiene uno, o el servicio descansa). */
  oferta: { precio: string; minutos: string } | null;
  /** Se acabó una bolsa de la prueba, pero la del otro modo todavía tiene: el botón que lleva ahí. */
  otroModo?: string;
}

export function textoCierre(motivo: MotivoCierre, saldo: SaldoVoz, p: PrecioVoz, ahora: number, otro: { modo: ModoVoz; saldo: SaldoVoz } | null = null): TextoCierre {
  if (motivo === 'tope_global') {
    const titulo = 'Wero descansa por hoy';
    return { titulo, cuerpo: 'La conversación de voz no está disponible por ahora. Tus minutos no se gastaron.', linea: titulo, oferta: null };
  }
  if (saldo.plan === 'suscrito' && saldo.reinicioEn !== null) {
    const dia = etiquetaDia(saldo.reinicioEn, ahora);
    return {
      titulo: 'Se acabaron tus minutos del mes',
      cuerpo: saldo.renueva === false ? `Cancelaste tu plan y termina el ${dia}. Puedes reactivarlo en Google Play.` : `Tus ${saldo.minutosMes ?? p.minutosIncluidosMes} minutos vuelven el ${dia}.`,
      linea: SIN_MINUTOS,
      oferta: null,
    };
  }
  const barato = p.planes[0];
  const oferta = barato ? { precio: `Planes desde $${barato.precioMxn}`, minutos: `${barato.minutosMes} minutos al mes` } : null;
  if (otro && !sinMinutos(otro.saldo)) {
    return {
      titulo: `Se acabó tu prueba de ${NOMBRE_MODO[otroModo(otro.modo)]}`,
      cuerpo: `${textoMinutos(otro.saldo)} de prueba en ${NOMBRE_MODO[otro.modo]}.`,
      linea: SIN_MINUTOS,
      oferta,
      otroModo: `Ir a ${NOMBRE_MODO[otro.modo]}`,
    };
  }
  return {
    titulo: 'Se acabó tu prueba gratis',
    cuerpo: 'Con un plan tienes minutos para hablar con Wero cada mes.',
    linea: SIN_MINUTOS,
    oferta,
  };
}
