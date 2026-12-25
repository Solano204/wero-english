import { esSesionGuardada, type SesionVoz } from '@/domain/vozEnVivo';
import { borrarVoz, guardarVoz, leerVoz } from './guardadoVoz';

/**
 * The voice session the Worker gave this account, kept on the phone so that talking to Wero does not ask for the
 * Google account again. It only opens voice conversations for that account, for a limited time. One per account.
 * It is kept out of the Android backup (guardadoVoz.ts).
 */
const nombre = (sub: string): string => `sesion-${sub}`;
const llaveVieja = (sub: string): string => `wero:voz:sesion:${sub}`;

export async function leerSesionVoz(sub: string): Promise<SesionVoz | null> {
  try {
    const s = await leerVoz(nombre(sub), llaveVieja(sub));
    return esSesionGuardada(s) ? s : null;
  } catch {
    return null;
  }
}

export async function guardarSesionVoz(sub: string, sesion: SesionVoz): Promise<void> {
  guardarVoz(nombre(sub), sesion);
}

export async function olvidarSesionVoz(sub: string): Promise<void> {
  await borrarVoz(nombre(sub), llaveVieja(sub));
}
