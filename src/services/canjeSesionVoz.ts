import { VOZ } from '@/config/voz';
import { sesionDeRespuesta, type SesionVoz } from '@/domain/vozEnVivo';
import { guardarSesionVoz } from '@/services/sesionVoz';

type Enviar = (url: string, cabeceras: Record<string, string>) => Promise<{ status: number; cuerpo: unknown }>;
type Guardar = (sub: string, sesion: SesionVoz) => Promise<void>;

const enviarDeVerdad: Enviar = async (url, cabeceras) => {
  const r = await fetch(url, { method: 'POST', headers: cabeceras });
  return { status: r.status, cuerpo: await r.json().catch(() => null) };
};

/**
 * Trades a Google idToken of this account for the Worker's voice session and keeps it on the phone. Done at sign-in
 * (when choosing the account is expected) so that talking to Wero later asks for nothing. Small on purpose: signing
 * in must not pull in the voice conversation. Never throws; without a session the account is proven another way.
 */
export async function canjearSesionDeVoz(sub: string, idToken: string, enviar: Enviar = enviarDeVerdad, guardar: Guardar = guardarSesionVoz): Promise<SesionVoz | null> {
  if (VOZ.workerUrl === '') return null;
  try {
    const r = await enviar(`${VOZ.workerUrl}/voz/sesion`, { Authorization: `Bearer ${idToken}` });
    const sesion = sesionDeRespuesta(r.status, r.cuerpo, sub);
    if (sesion) await guardar(sub, sesion);
    return sesion;
  } catch {
    return null;
  }
}
