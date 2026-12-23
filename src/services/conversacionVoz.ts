import { VOZ } from '@/config/voz';

export type ErrorConexion = 'no_disponible' | 'sin_minutos' | 'tope_global' | 'red';
export type ResultadoConexion = { ok: true; cerrar: () => void } | { ok: false; error: ErrorConexion };

/** Hay Worker al cual llamar. Sin él, la pantalla dice que la voz aún no está disponible. */
export const servicioConfigurado = (): boolean => VOZ.workerUrl !== '';

// ponytail: falta el transporte real (WebSocket al Worker con el idToken de Google y audio PCM en vivo de ida y vuelta).
// Mientras no exista, nunca abre una sesión ni gasta minutos.
export async function abrirConversacion(): Promise<ResultadoConexion> {
  return { ok: false, error: 'no_disponible' };
}
