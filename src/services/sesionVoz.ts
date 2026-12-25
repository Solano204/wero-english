import AsyncStorage from '@react-native-async-storage/async-storage';
import { esSesionGuardada, type SesionVoz } from '@/domain/vozEnVivo';

/**
 * The voice session the Worker gave this account, kept on the phone so that talking to Wero does not ask for the
 * Google account again. It only opens voice conversations for that account, for a limited time. One per account.
 */
const llave = (sub: string): string => `wero:voz:sesion:${sub}`;

export async function leerSesionVoz(sub: string): Promise<SesionVoz | null> {
  try {
    const crudo = await AsyncStorage.getItem(llave(sub));
    const s: unknown = crudo ? JSON.parse(crudo) : null;
    return esSesionGuardada(s) ? s : null;
  } catch {
    return null;
  }
}

export async function guardarSesionVoz(sub: string, sesion: SesionVoz): Promise<void> {
  await AsyncStorage.setItem(llave(sub), JSON.stringify(sesion));
}

export async function olvidarSesionVoz(sub: string): Promise<void> {
  await AsyncStorage.removeItem(llave(sub));
}
