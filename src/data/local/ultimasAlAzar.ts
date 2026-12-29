import AsyncStorage from '@react-native-async-storage/async-storage';
import { ultimasValidas, type AlAzar } from '@/domain/palabraVoz';

/** Dónde se guardan, por cuenta, las últimas que dio «Al azar». «Borrar mis datos» se las lleva (borrado.ts). */
const clave = (usuarioId: number) => `wero:ultimas-al-azar:${usuarioId}`;

export async function leerUltimasAlAzar(usuarioId: number): Promise<AlAzar[]> {
  try {
    return ultimasValidas(JSON.parse((await AsyncStorage.getItem(clave(usuarioId))) ?? '[]'));
  } catch {
    return [];
  }
}

export async function guardarUltimasAlAzar(usuarioId: number, ultimas: readonly AlAzar[]): Promise<void> {
  try {
    await AsyncStorage.setItem(clave(usuarioId), JSON.stringify(ultimas));
  } catch {
    // Sin esto solo podría repetirse alguna: no vale dejar a la persona sin frase.
  }
}
