import AsyncStorage from '@react-native-async-storage/async-storage';
import { historialValido, type ConversacionVoz } from '@/domain/historialVoz';

/** The voice conversations of each user, on the phone only. The key is listed in services/cuenta/borrado.ts. */
export const llaveHistorialVoz = (usuarioId: number): string => `wero:voz:historial:${usuarioId}`;

export async function leerHistorialVoz(usuarioId: number): Promise<ConversacionVoz[]> {
  try {
    const crudo = await AsyncStorage.getItem(llaveHistorialVoz(usuarioId));
    return historialValido(crudo ? JSON.parse(crudo) : null);
  } catch {
    return [];
  }
}

export async function guardarHistorialVoz(usuarioId: number, historial: readonly ConversacionVoz[]): Promise<void> {
  await AsyncStorage.setItem(llaveHistorialVoz(usuarioId), JSON.stringify(historial));
}
